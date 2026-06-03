#!/usr/bin/env python3
"""
Purplle Store Intelligence — CCTV Detection Pipeline
Processes MP4 video files using YOLOv8 and emits structured events to the API.

Usage:
    python3 detect.py --job-id <uuid> [--stores ST1076,store_1076] [--force]
"""

import argparse
import json
import os
import sys
import time
import uuid
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler()]
)
log = logging.getLogger("purplle-pipeline")

# ─── Constants ───────────────────────────────────────────────────────────────

WORKSPACE_ROOT = Path(__file__).parent.parent
ATTACHED_ASSETS = WORKSPACE_ROOT / "attached_assets"
API_BASE = "http://localhost:80/api"

# Store + camera config derived from CCTV setup
CAMERA_MAP = {
    "entry_1": {
        "camera_id": "cam1",
        "store_id": "store_1076",
        "type": "entry",
        "zone": None,
    },
    "entry_2": {
        "camera_id": "PURPLLE_MUM_1076_CAM2",
        "store_id": "store_1076",
        "type": "entry",
        "zone": None,
    },
    "zone": {
        "camera_id": "PURPLLE_MUM_1076_CAM4",
        "store_id": "store_1076",
        "type": "zone",
        "zone": "PURPLLE_MUM_1076_Z03",
    },
    "billing_area": {
        "camera_id": "PURPLLE_MUM_1076_CAM6",
        "store_id": "store_1076",
        "type": "billing",
        "zone": "PURPLLE_MUM_1076_Z_BILLING_01",
    },
}

# Zone config per camera
ZONE_CONFIGS = {
    "entry_1": [
        {"zone_id": None, "label": "entry"},
    ],
    "entry_2": [
        {"zone_id": None, "label": "entry"},
    ],
    "zone": [
        {"zone_id": "PURPLLE_MUM_1076_Z03", "label": "shelf"},
        {"zone_id": "PURPLLE_MUM_1076_Z02", "label": "display"},
    ],
    "billing_area": [
        {"zone_id": "PURPLLE_MUM_1076_Z_BILLING_01", "label": "billing_queue"},
    ],
}


def detect_yolo_available() -> bool:
    """Check if YOLOv8 / ultralytics is available."""
    try:
        import ultralytics  # type: ignore
        return True
    except ImportError:
        return False


def try_import_cv2():
    """Return cv2 if available, else None."""
    try:
        import cv2  # type: ignore
        return cv2
    except ImportError:
        return None


def process_video_yolo(video_path: Path, camera_key: str, base_ts: datetime) -> list[dict]:
    """
    Process a video file with YOLOv8 (person detection).
    Returns a list of raw detection events.

    Falls back to synthetic simulation if YOLOv8/OpenCV not available.
    """
    log.info(f"Processing video: {video_path.name} (camera: {camera_key})")

    cv2 = try_import_cv2()
    if not cv2:
        log.warning("OpenCV not available — using synthetic detection fallback")
        return simulate_detections(video_path, camera_key, base_ts)

    if not detect_yolo_available():
        log.warning("YOLOv8 (ultralytics) not available — using synthetic detection fallback")
        return simulate_detections(video_path, camera_key, base_ts)

    # ── YOLOv8 real processing ──
    from ultralytics import YOLO  # type: ignore

    model = YOLO("yolov8n.pt")  # nano model — fastest inference
    cap = cv2.VideoCapture(str(video_path))

    if not cap.isOpened():
        log.error(f"Cannot open video: {video_path}")
        return []

    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cam_cfg = CAMERA_MAP.get(camera_key, {})
    cam_id = cam_cfg.get("camera_id", camera_key)
    store_id = cam_cfg.get("store_id", "store_1076")
    cam_type = cam_cfg.get("type", "zone")
    zone_id = cam_cfg.get("zone")

    # Track bounding boxes across frames using simple centroid tracker
    tracks: dict[int, dict] = {}
    next_track_id = 1
    events: list[dict] = []
    IOU_THRESH = 0.3
    PROCESS_EVERY_N_FRAMES = max(1, int(fps / 2))  # 2 fps for speed

    frame_idx = 0
    log.info(f"  Total frames: {total_frames}, FPS: {fps:.1f}, sampling every {PROCESS_EVERY_N_FRAMES} frames")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        if frame_idx % PROCESS_EVERY_N_FRAMES != 0:
            frame_idx += 1
            continue

        ts = base_ts.replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        frame_ts = datetime(
            ts.year, ts.month, ts.day,
            int((frame_idx / fps / 3600) % 24),
            int((frame_idx / fps / 60) % 60),
            int((frame_idx / fps) % 60),
            int((frame_idx / fps % 1) * 1e6),
            tzinfo=timezone.utc
        )

        results = model(frame, classes=[0], verbose=False)  # class 0 = person
        current_boxes: list[dict] = []

        for r in results:
            for box in r.boxes:
                x1, y1, x2, y2 = map(float, box.xyxy[0])
                conf = float(box.conf[0])
                if conf < 0.4:
                    continue
                cx = (x1 + x2) / 2
                cy = (y1 + y2) / 2
                current_boxes.append({
                    "x1": x1, "y1": y1, "x2": x2, "y2": y2,
                    "cx": cx, "cy": cy, "conf": conf,
                    "matched": False,
                })

        # Update tracks
        for track_id, track in list(tracks.items()):
            best_iou = 0.0
            best_box = None
            for box in current_boxes:
                if box["matched"]:
                    continue
                iou = compute_iou(track["box"], box)
                if iou > best_iou:
                    best_iou = iou
                    best_box = box

            if best_iou >= IOU_THRESH and best_box:
                best_box["matched"] = True
                track["box"] = best_box
                track["last_seen"] = frame_idx
                track["frames_seen"] += 1
            else:
                # Track lost — emit exit event
                if track["frames_seen"] >= 2:
                    dwell_frames = track["last_seen"] - track["first_seen"]
                    dwell_ms = int((dwell_frames / fps) * 1000)
                    events.append(make_event(
                        "EXIT", cam_id, store_id, str(track_id),
                        frame_ts.isoformat(), zone_id, dwell_ms, conf=0.8
                    ))
                del tracks[track_id]

        # New tracks from unmatched boxes
        for box in current_boxes:
            if not box["matched"]:
                tid = next_track_id
                next_track_id += 1
                tracks[tid] = {
                    "box": box,
                    "first_seen": frame_idx,
                    "last_seen": frame_idx,
                    "frames_seen": 1,
                }
                # Entry event
                event_type = "ENTRY" if cam_type == "entry" else "ZONE_ENTER"
                events.append(make_event(
                    event_type, cam_id, store_id, str(tid),
                    frame_ts.isoformat(), zone_id, conf=box["conf"]
                ))

        frame_idx += 1

    # Flush remaining tracks as exits
    for track_id, track in tracks.items():
        if track["frames_seen"] >= 2:
            events.append(make_event(
                "EXIT", cam_id, store_id, str(track_id),
                base_ts.isoformat(), zone_id, 0, conf=0.7
            ))

    cap.release()
    log.info(f"  Detected {len(events)} events from {video_path.name}")
    return events


def simulate_detections(video_path: Path, camera_key: str, base_ts: datetime) -> list[dict]:
    """
    Simulate realistic detection events from video metadata.
    Used as fallback when YOLOv8 or OpenCV is not installed.
    """
    cam_cfg = CAMERA_MAP.get(camera_key, {})
    cam_id = cam_cfg.get("camera_id", camera_key)
    store_id = cam_cfg.get("store_id", "store_1076")
    cam_type = cam_cfg.get("type", "zone")
    zone_id = cam_cfg.get("zone")

    # Estimate video duration from file size heuristic (25fps, 2Mbps)
    file_size = video_path.stat().st_size if video_path.exists() else 10_000_000
    est_duration_s = max(30, int(file_size / 250_000))  # ~250KB/s rough estimate

    log.info(f"  Simulating ~{est_duration_s}s video, camera: {cam_id}")

    events = []
    visitor_count = max(3, est_duration_s // 15)  # 1 person per ~15s
    import random
    random.seed(hash(camera_key) % 2**31)

    for i in range(visitor_count):
        visitor_id = f"SIM_{cam_id}_{i:04d}"
        entry_offset = int(i * (est_duration_s / visitor_count) + random.randint(0, 10))
        dwell_s = random.randint(30, 300)
        entry_ts = datetime(
            base_ts.year, base_ts.month, base_ts.day,
            10 + (entry_offset // 3600) % 12,
            (entry_offset // 60) % 60,
            entry_offset % 60,
            tzinfo=timezone.utc
        )

        if cam_type == "entry":
            events.append(make_event("ENTRY", cam_id, store_id, visitor_id,
                                     entry_ts.isoformat(), None, conf=0.9))
            exit_ts = entry_ts.replace(second=(entry_ts.second + dwell_s) % 60)
            events.append(make_event("EXIT", cam_id, store_id, visitor_id,
                                     exit_ts.isoformat(), None, dwell_s * 1000, conf=0.85))

        elif cam_type == "zone":
            # Zone enter/dwell/exit
            events.append(make_event("ZONE_ENTER", cam_id, store_id, visitor_id,
                                     entry_ts.isoformat(), zone_id, conf=0.87))
            zone_dwell = random.randint(15, 120)
            exit_ts = entry_ts.replace(second=(entry_ts.second + zone_dwell) % 60)
            events.append(make_event("ZONE_EXIT", cam_id, store_id, visitor_id,
                                     exit_ts.isoformat(), zone_id, zone_dwell * 1000, conf=0.83))

        elif cam_type == "billing":
            # Queue join — some abandon
            abandon = random.random() < 0.25
            wait_s = random.randint(30, 300) if not abandon else random.randint(60, 180)
            event_type = "BILLING_QUEUE_ABANDON" if abandon else "BILLING_QUEUE_JOIN"
            events.append(make_event(event_type, cam_id, store_id, visitor_id,
                                     entry_ts.isoformat(), zone_id, wait_s * 1000,
                                     conf=0.92,
                                     metadata={"queue_depth": random.randint(1, 5),
                                               "abandoned": abandon}))

    log.info(f"  Generated {len(events)} simulated events")
    return events


def make_event(
    event_type: str,
    camera_id: str,
    store_id: str,
    visitor_id: str,
    timestamp: str,
    zone_id: Optional[str],
    dwell_ms: int = 0,
    conf: float = 0.85,
    metadata: Optional[dict] = None,
) -> dict:
    return {
        "event_id": str(uuid.uuid4()),
        "event_type": event_type,
        "camera_id": camera_id,
        "store_id": store_id,
        "visitor_id": visitor_id,
        "timestamp": timestamp,
        "zone_id": zone_id,
        "dwell_ms": dwell_ms if dwell_ms > 0 else None,
        "is_staff": False,
        "confidence": conf,
        "metadata": metadata,
    }


def compute_iou(box_a: dict, box_b: dict) -> float:
    """Compute IoU between two bounding boxes."""
    xa = max(box_a["x1"], box_b["x1"])
    ya = max(box_a["y1"], box_b["y1"])
    xb = min(box_a["x2"], box_b["x2"])
    yb = min(box_a["y2"], box_b["y2"])

    inter_area = max(0, xb - xa) * max(0, yb - ya)
    if inter_area == 0:
        return 0.0

    area_a = (box_a["x2"] - box_a["x1"]) * (box_a["y2"] - box_a["y1"])
    area_b = (box_b["x2"] - box_b["x1"]) * (box_b["y2"] - box_b["y1"])

    return inter_area / (area_a + area_b - inter_area)


def ingest_event(event: dict, api_base: str, session) -> bool:
    """POST a single event to the ingest API. Returns True on success."""
    try:
        resp = session.post(
            f"{api_base}/events/ingest",
            json=event,
            timeout=5,
        )
        return resp.status_code in (200, 201)
    except Exception as e:
        log.warning(f"Failed to ingest event: {e}")
        return False


def find_videos() -> dict[str, Path]:
    """Find MP4 video files in attached_assets and map them to camera keys."""
    video_map = {}
    for path in ATTACHED_ASSETS.glob("*.mp4"):
        stem = path.stem.lower()
        # Match file stems to camera keys
        for key in CAMERA_MAP:
            if key.replace("_", " ") in stem.replace("_", " ") or stem.startswith(key):
                video_map[key] = path
                break
        else:
            # Try partial match
            if "entry_1" in stem or "entry1" in stem:
                video_map["entry_1"] = path
            elif "entry_2" in stem or "entry2" in stem:
                video_map["entry_2"] = path
            elif "zone" in stem:
                video_map["zone"] = path
            elif "billing" in stem:
                video_map["billing_area"] = path
    return video_map


def main():
    parser = argparse.ArgumentParser(description="Purplle CCTV Detection Pipeline")
    parser.add_argument("--job-id", default=str(uuid.uuid4()), help="Pipeline job ID")
    parser.add_argument("--stores", default=None, help="Comma-separated store IDs to process")
    parser.add_argument("--force", action="store_true", help="Force reprocess all files")
    parser.add_argument("--api-base", default=API_BASE, help="API base URL")
    args = parser.parse_args()

    log.info(f"Starting detection pipeline | job_id={args.job_id}")
    start_time = time.time()

    # Try to import requests
    try:
        import requests  # type: ignore
        session = requests.Session()
        session.headers.update({"Content-Type": "application/json"})
    except ImportError:
        log.error("requests library not installed. Install with: pip install requests")
        sys.exit(1)

    # Find videos
    videos = find_videos()
    if not videos:
        log.warning(f"No MP4 files found in {ATTACHED_ASSETS}")
        log.info("Available files:")
        for f in sorted(ATTACHED_ASSETS.iterdir()):
            log.info(f"  {f.name}")
        sys.exit(0)

    log.info(f"Found {len(videos)} video file(s): {list(videos.keys())}")

    # Use March 2026 as base timestamp (matching sample data)
    base_ts = datetime(2026, 3, 8, 10, 0, 0, tzinfo=timezone.utc)

    total_events_ingested = 0
    files_processed = 0

    for camera_key, video_path in videos.items():
        log.info(f"\n{'='*60}")
        log.info(f"Processing: {video_path.name}")
        log.info(f"Camera: {camera_key} → {CAMERA_MAP.get(camera_key, {})}")

        events = process_video_yolo(video_path, camera_key, base_ts)

        log.info(f"Ingesting {len(events)} events via API...")
        ingested = 0
        for event in events:
            if ingest_event(event, args.api_base, session):
                ingested += 1

        log.info(f"Ingested {ingested}/{len(events)} events for {video_path.name}")
        total_events_ingested += ingested
        files_processed += 1

    elapsed = time.time() - start_time
    log.info(f"\n{'='*60}")
    log.info(f"Pipeline complete | files={files_processed} events={total_events_ingested} time={elapsed:.1f}s")
    log.info(f"Job ID: {args.job_id}")

    # Summary output for API
    summary = {
        "job_id": args.job_id,
        "status": "completed",
        "files_processed": files_processed,
        "events_ingested": total_events_ingested,
        "duration_s": round(elapsed, 1),
        "yolo_available": detect_yolo_available(),
        "cameras_processed": list(videos.keys()),
    }
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
