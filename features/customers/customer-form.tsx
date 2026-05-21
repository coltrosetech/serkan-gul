import { Button } from "@/components/button";

export function CustomerForm({ action }: { action: (formData: FormData) => void | Promise<void> }) {
  return (
    <form action={action} className="grid gap-3 rounded-panel border border-brand-line bg-white p-4">
      <input aria-label="Şirket adı" name="companyName" required placeholder="Şirket adı" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <input aria-label="Yetkili kişi" name="contactName" placeholder="Yetkili kişi" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <input aria-label="E-posta" name="email" placeholder="E-posta" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <input aria-label="Sektör" name="sector" placeholder="Sektör" className="rounded-xl border border-brand-line px-3 py-2 text-sm font-semibold" />
      <Button type="submit">Müşteri Ekle</Button>
    </form>
  );
}
