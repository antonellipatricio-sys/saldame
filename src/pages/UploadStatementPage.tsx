import { UploadFileSection } from '@/components/upload/UploadFileSection';

export function UploadStatementPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Subir resumen</h1>
        <p className="text-slate-500 text-sm mt-1">
          Excel de Santander o PDF de Mercado Pago. Los consumos de cada adicional quedan asignados solos.
        </p>
      </div>
      <UploadFileSection />
    </div>
  );
}
