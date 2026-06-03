import { useListStores, getListStoresQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";

export function StoreSelector({ currentStoreId }: { currentStoreId: string | null }) {
  const [, setLocation] = useLocation();
  const { data, isLoading } = useListStores({ query: { queryKey: getListStoresQueryKey() } });

  if (isLoading) {
    return <div className="h-10 bg-gray-200 border-2 border-black animate-pulse"></div>;
  }

  const stores = data?.stores || [];

  return (
    <select
      className="w-full h-10 border-2 border-black bg-white font-bold px-2 focus:outline-none focus:ring-0 shadow-[2px_2px_0_0_black]"
      value={currentStoreId || ""}
      onChange={(e) => {
        const val = e.target.value;
        if (val) {
          setLocation(`/store/${val}`);
        } else {
          setLocation(`/`);
        }
      }}
    >
      <option value="">Global Overview</option>
      {stores.map((store) => (
        <option key={store.store_id} value={store.store_id}>
          {store.name}
        </option>
      ))}
    </select>
  );
}
