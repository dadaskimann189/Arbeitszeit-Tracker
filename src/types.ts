export interface TimeEntry {
  id: string;
  description: string;
  startTime: string; // ISO string
  endTime: string;   // ISO string
  durationSeconds: number;
  hourlyRate: number;
  earnings: number;
}

export interface InvoiceConfig {
  myName: string;
  myAddress: string;
  myEmail: string;
  clientName: string;
  clientAddress: string;
  invoiceNumber: string;
  taxRate: number; // in percentage, e.g., 19 for MWSt in Germany, or 0
  dateFrom: string; // YYYY-MM-DD
  dateTo: string;   // YYYY-MM-DD
}
