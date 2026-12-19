export type DashboardTab =
  | 'perfumes'
  | 'categories'
  | 'offers'
  | 'shipping'
  | 'reviews'
  | 'faqs'
  | 'brand'
  | 'admins';

export interface DashboardNotice {
  type: 'success' | 'error';
  text: string;
}

export type ShowNoticeFn = (type: 'success' | 'error', text: string) => void;
