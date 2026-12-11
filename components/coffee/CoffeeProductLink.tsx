import { Link2 } from "lucide-react";
import { coffeeProduct } from "@/lib/coffee-catalog";
import type { CoffeeBean } from "@/lib/coffee-db";
import styles from "./coffee.module.css";

export function CoffeeProductLink({ bean }: { bean: CoffeeBean }) {
  const product = coffeeProduct(bean);
  if (!product) return null;
  const label = product.seller ?? "Product page";
  return <a href={product.url} className={styles.productLink} target="_blank" rel="noopener noreferrer" title={label} aria-label={`${bean.name} — ${label} (opens in a new tab)`}>
    <Link2 size={15} aria-hidden="true" />
  </a>;
}
