export interface AdminNavCatalogItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'System & Apps' | 'Finance & Analytics' | 'Patients' | 'Clinical' | 'Store & Products' | 'Navigation';
  keywords: string[];
  icon: string;
  view: string;
  badge?: string;
}
