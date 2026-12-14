import Image from 'next/image';
import { PRODUCT_MARK, PRODUCT_NAME, PRODUCT_SUBTITLE } from '../lib/product-brand';

export function ProductBrand({ inverse = false }: { inverse?: boolean }) {
  return (
    <div className={`product-brand${inverse ? ' product-brand--inverse' : ''}`}>
      <Image
        className="product-brand__mark"
        src={PRODUCT_MARK}
        alt=""
        width={48}
        height={48}
        unoptimized
      />
      <span className="product-brand__copy">
        <strong>{PRODUCT_NAME}</strong>
        <small>{PRODUCT_SUBTITLE}</small>
      </span>
    </div>
  );
}
