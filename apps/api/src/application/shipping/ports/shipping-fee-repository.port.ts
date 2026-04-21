export interface ShippingFeeLookup {
  governorate: string;
  weightBandKg: '0-1' | '1-3' | '3+';
}

export interface ShippingFeeRepository {
  lookup(input: ShippingFeeLookup): Promise<number | null>;
}
