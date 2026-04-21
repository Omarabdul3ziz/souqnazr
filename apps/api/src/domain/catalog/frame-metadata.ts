import { ValidationError } from '../../application/shared/errors';

export const FRAME_SHAPES = [
  'round',
  'square',
  'rectangular',
  'oval',
  'cat_eye',
  'aviator',
  'wayfarer',
  'geometric',
  'browline',
  'rimless',
] as const;
export type FrameShape = (typeof FRAME_SHAPES)[number];

export const FRAME_MATERIALS = [
  'acetate',
  'metal',
  'titanium',
  'plastic',
  'wood',
  'mixed',
] as const;
export type FrameMaterial = (typeof FRAME_MATERIALS)[number];

export const GENDERS = ['men', 'women', 'unisex', 'kids'] as const;
export type Gender = (typeof GENDERS)[number];

export class FrameMetadata {
  readonly brand: string;
  readonly shape: FrameShape;
  readonly material: FrameMaterial;
  readonly color: string;
  readonly gender: Gender;

  private constructor(
    brand: string,
    shape: FrameShape,
    material: FrameMaterial,
    color: string,
    gender: Gender,
  ) {
    this.brand = brand;
    this.shape = shape;
    this.material = material;
    this.color = color;
    this.gender = gender;
  }

  static of(input: {
    brand: string;
    shape: FrameShape;
    material: FrameMaterial;
    color: string;
    gender: Gender;
  }): FrameMetadata {
    const brand = input.brand?.trim();
    if (!brand || brand.length < 2) {
      throw new ValidationError('brand is required');
    }
    if (!FRAME_SHAPES.includes(input.shape)) {
      throw new ValidationError(`invalid frame shape: ${input.shape}`);
    }
    if (!FRAME_MATERIALS.includes(input.material)) {
      throw new ValidationError(`invalid frame material: ${input.material}`);
    }
    const color = input.color?.trim();
    if (!color || color.length < 2) {
      throw new ValidationError('color is required');
    }
    if (!GENDERS.includes(input.gender)) {
      throw new ValidationError(`invalid gender: ${input.gender}`);
    }
    return new FrameMetadata(brand, input.shape, input.material, color, input.gender);
  }
}
