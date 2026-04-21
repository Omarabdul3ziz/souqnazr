export { Product, type ProductSnapshot } from './product';
export { ProductId } from './product-id';
export { Money, type Currency } from './money';
export { LocalizedText, type Locale } from './localized-text';
export {
  FrameMetadata,
  FRAME_SHAPES,
  FRAME_MATERIALS,
  GENDERS,
  type FrameShape,
  type FrameMaterial,
  type Gender,
} from './frame-metadata';
export { PRODUCT_STATUSES, type ProductStatus } from './product-status';
export { ProductCreated, ProductPriceChanged, ProductStatusChanged } from './events';
