"use client";

import { useState, type ReactNode } from "react";
import { Coffee, ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { coffeeDisplayName, coffeeProduct } from "@/lib/coffee-catalog";
import { coffeePhotoUrls, type CoffeeBean } from "@/lib/coffee-db";
import styles from "./coffee.module.css";

export function CoffeeCover({ bean, className, describe = false }: { bean: CoffeeBean; className: string; describe?: boolean }) {
  const saved = coffeePhotoUrls(bean);
  const product = coffeeProduct(bean);
  const productPhoto = product?.imageUrl;
  const images = productPhoto
    ? [...new Set(product.preferImage ? [productPhoto, ...saved] : [...saved, productPhoto])]
    : saved;
  const name = coffeeDisplayName(bean);
  return <CoverImage key={JSON.stringify(images)} images={images} productPhoto={productPhoto} className={className} name={name} alt={describe ? name : ""} />;
}

export function CoffeePhotoPreview({ src, name, className, fromRoaster, children }: { src: string; name: string; className: string; fromRoaster?: boolean; children: ReactNode }) {
  return <Dialog>
    <DialogTrigger className={`${className} ${styles.photoTrigger}`} aria-label={`Enlarge photo of ${name}`} data-product-photo={fromRoaster || undefined}>
      {children}
      <span className={styles.photoZoom} aria-hidden="true"><ZoomIn size={15} /></span>
    </DialogTrigger>
    <DialogContent className="w-[min(52rem,calc(100%-2rem))] sm:max-w-none">
      <DialogTitle className="pr-8 leading-snug">{name}</DialogTitle>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={name} className={styles.enlargedPhoto} referrerPolicy="no-referrer" />
    </DialogContent>
  </Dialog>;
}

function CoverImage({ images, productPhoto, className, name, alt }: { images: string[]; productPhoto?: string; className: string; name: string; alt: string }) {
  const [index, setIndex] = useState(0);
  const src = images[index];
  const fromRoaster = !!src && src === productPhoto;
  return src
    ? <CoffeePhotoPreview src={src} name={name} className={className} fromRoaster={fromRoaster}>
      {/* Journal and roaster assets are served from their original hosts. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={src} src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setIndex(index + 1)} />
      {fromRoaster ? <span className={styles.photoCredit}>Roaster photo</span> : null}
    </CoffeePhotoPreview>
    : <span className={className}><span className={styles.photoEmpty}><Coffee size={22} aria-hidden="true" /><span>No photo yet</span></span></span>;
}
