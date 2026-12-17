export const maxImageBytes = 2 * 1024 * 1024;

export function imageFileError(file: File) {
  if (file.size > maxImageBytes) return "La imagen pesa más de 2 MB.";
  return "";
}
