// فرمت نمایش قیمت به تومان فارسی
export function formatToman(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'استعلام قیمت';
  }
  return new Intl.NumberFormat('fa-IR').format(Number(value)) + ' تومان';
}
