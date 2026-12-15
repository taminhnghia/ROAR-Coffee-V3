import { useEffect, useState } from 'react';
import type { Product } from '../context/StoreContext';

const STORAGE_KEY = 'roar_compare_products_v1';
const MAX_COMPARE = 3;

type Listener = () => void;
const listeners = new Set<Listener>();

function readCompareList(): Product[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

let cachedList: Product[] | null = null;

function getList(): Product[] {
  if (cachedList === null) cachedList = readCompareList();
  return cachedList;
}

function setList(next: Product[]) {
  cachedList = next.slice(0, MAX_COMPARE);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cachedList));
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn());
}

export function toggleCompareProduct(product: Product): { added: boolean; full: boolean } {
  const curr = getList();
  const exists = curr.some((p) => p.slug === product.slug);
  if (exists) {
    setList(curr.filter((p) => p.slug !== product.slug));
    return { added: false, full: false };
  }
  if (curr.length >= MAX_COMPARE) {
    return { added: false, full: true };
  }
  setList([...curr, product]);
  return { added: true, full: false };
}

export function removeCompareProduct(slug: string) {
  setList(getList().filter((p) => p.slug !== slug));
}

export function clearCompareProducts() {
  setList([]);
}

export function useCompareProducts() {
  const [items, setItems] = useState<Product[]>(() => getList());

  useEffect(() => {
    const sync = () => setItems([...getList()]);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return {
    items,
    maxItems: MAX_COMPARE,
    isCompared: (slug: string) => items.some((p) => p.slug === slug),
    toggle: toggleCompareProduct,
    remove: removeCompareProduct,
    clear: clearCompareProducts,
  };
}
