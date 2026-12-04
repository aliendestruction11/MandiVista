import { Linking, Platform } from "react-native";

/**
 * MandiVista's own WhatsApp line, digits only with country code (e.g. 919876543210).
 * Set EXPO_PUBLIC_WHATSAPP_NUMBER; until it is set the link opens WhatsApp's contact
 * picker with the message already filled in, so nothing breaks.
 */
export const WHATSAPP_NUMBER = (process.env.EXPO_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

export function whatsappUrl(message: string): string {
  const text = encodeURIComponent(message);
  return WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${text}` : `https://wa.me/?text=${text}`;
}

/** Opens WhatsApp with `message` ready to send. Returns false if it could not be opened. */
export async function openWhatsApp(message: string): Promise<boolean> {
  const url = whatsappUrl(message);
  try {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
      return true;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
