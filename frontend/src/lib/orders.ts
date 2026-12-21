// NOUVEAU : libellés et liens partagés pour le paiement et le suivi de commande.
import type { ApiOrderStatus, ApiPaymentStatus } from "@/api/types"

export const orderStatusLabels: Record<ApiOrderStatus, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  preparing: "En préparation",
  delivered: "Livrée",
  cancelled: "Annulée",
}

export const paymentStatusLabels: Record<ApiPaymentStatus, string> = {
  pending: "En attente",
  paid: "Payé",
  failed: "Échec",
  refunded: "Remboursé",
}

const paymentMethodLabels: Record<string, string> = {
  mvola: "MVola",
  especes: "Espèces à la livraison",
  virement: "Virement bancaire",
}

export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return "Non précisé"
  return paymentMethodLabels[method] ?? method
}

export function normalizePhoneNumber(value: string | null | undefined): string {
  return value?.replace(/[^\d]/g, "") ?? ""
}

export function whatsappHref(
  number: string | null | undefined,
  message?: string,
): string | null {
  const normalized = normalizePhoneNumber(number)
  if (!normalized) return null
  const query = message ? `?text=${encodeURIComponent(message)}` : ""
  return `https://wa.me/${normalized}${query}`
}
