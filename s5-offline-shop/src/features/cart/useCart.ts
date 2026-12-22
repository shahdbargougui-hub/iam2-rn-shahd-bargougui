import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { cartRepo, type CartItem, type NewCartItem } from '@/db/cartRepo';
import { api } from '@/lib/api';

const CART_KEY = ['cart'] as const;

export function useCart() {
  const db = useSQLiteContext();
  const query = useQuery({
    queryKey: CART_KEY,
    queryFn: () => cartRepo(db).all(),
    staleTime: Infinity,
    networkMode: 'always',
  });
  const items = query.data ?? [];
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  return { items, total, count, isPending: query.isPending };
}

export function useAddToCart() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: NewCartItem) => cartRepo(db).add(item),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CART_KEY }),
    networkMode: 'always',
  });
}

export function useRemoveFromCart() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: number) => cartRepo(db).remove(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CART_KEY }),
    networkMode: 'always',
  });
}

type RemoteCart = { id: number; total: number; totalQuantity: number };

// Sends the cart to DummyJSON (simulated write). Offline, the mutation is paused, then resumed.
export function useCheckout() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: CartItem[]) =>
      api<RemoteCart>('/carts/add', {
        method: 'POST',
        body: JSON.stringify({
          userId: 1,
          products: items.map((item) => ({ id: item.product_id, quantity: item.quantity })),
        }),
      }),
    onSuccess: async () => {
      await cartRepo(db).clear();
      await queryClient.invalidateQueries({ queryKey: CART_KEY });
    },
  });
}
