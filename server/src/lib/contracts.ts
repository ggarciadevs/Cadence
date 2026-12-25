import type { LicenseTierType } from "@prisma/client";
import PDFDocument from "pdfkit";
import { uploadBufferToS3 } from "./s3";

export interface LicenseContractData {
  orderId: string;
  issuedAt: Date;
  amountPaidCents: number;
  producerLegalName: string;
  producerDisplayName: string;
  buyerLegalName: string;
  buyerDisplayName: string;
  beatTitle: string;
  bpm: number;
  musicalKey: string;
  genre: string;
  tierType: LicenseTierType;
  streamLimit: number | null;
  termYears: number | null;
  licenseExpiresAt: Date | null;
  hasPriorActiveLeases: boolean;
}

const TIER_DESCRIPTIONS: Record<
  LicenseTierType,
  { heading: string; grantSummary: string; deliverables: string }
> = {
  MP3_LEASE: {
    heading: "Non-Exclusive MP3 Lease Agreement",
    grantSummary:
      "Licensor grants Licensee a non-exclusive, non-transferable license to synchronize, record vocals over, and distribute one (1) New Master Recording incorporating the Beat.",
    deliverables: "Untagged Master MP3 Audio File",
  },
  WAV_LEASE: {
    heading: "Non-Exclusive WAV Lease Agreement",
    grantSummary:
      "Licensor grants Licensee a non-exclusive, non-transferable license to synchronize, record vocals over, and distribute one (1) New Master Recording incorporating the Beat in lossless quality.",
    deliverables: "Untagged Master WAV Audio File (and MP3 if provided)",
  },
  STEMS_LEASE: {
    heading: "Non-Exclusive Trackout Stems Lease Agreement",
    grantSummary:
      "Licensor grants Licensee a non-exclusive, non-transferable license to mix, master, and distribute one (1) New Master Recording utilizing the individual multi-track audio stems.",
    deliverables: "Full Multi-Track Stems ZIP Archive (plus Master Audio)",
  },
  EXCLUSIVE: {
    heading: "Exclusive Rights Purchase Agreement",
    grantSummary:
      "Licensor hereby transfers exclusive commercial rights in and to the Beat composition to Licensee, removing the Beat from future public licensing on Cadence.",
    deliverables: "All Uploaded Master Files (WAV/MP3/Stems Archive)",
  },
};

function formatCurrency(cents: number): string {
  return `$${(cents / 100).toFixed(2)} USD`;
}

function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

export function generateLicensePdfBuffer(data: LicenseContractData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 56 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    const tierInfo = TIER_DESCRIPTIONS[data.tierType];

    // Header
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#CC5833")
      .text("CADENCE · MUSIC LICENSE AGREEMENT");
    doc.moveDown(0.3);
    doc
      .font("Helvetica-Bold")
      .fontSize(20)
      .fillColor("#1A1A1A")
      .text(tierInfo.heading);
    doc.moveDown(0.3);
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#52525B")
      .text(`Contract / Order ID: ${data.orderId}   |   Effective Date: ${formatDate(data.issuedAt)}`);

    doc.moveDown(1);
    doc.moveTo(56, doc.y).lineTo(556, doc.y).strokeColor("#D4D4D8").lineWidth(1).stroke();
    doc.moveDown(1);

    // 1. Parties
    doc.font("Helvetica-Bold").fontSize(12).fillColor("#2E4036").text("1. CONTRACTING PARTIES");
    doc.moveDown(0.4);
    doc
      .font("Helvetica")
      .fontSize(10.5)
      .fillColor("#1A1A1A")
      .text(`Licensor (Producer): ${data.producerLegalName} (p/k/a "${data.producerDisplayName}")`)
      .moveDown(0.25)
      .text(`Licensee (Artist): ${data.buyerLegalName} (p/k/a "${data.buyerDisplayName}")`);

    doc.moveDown(1);

    // 2. Composition & Deliverables
    doc.font("Helvetica-Bold").fontSize(12).fillColor("#2E4036").text("2. COMPOSITION & LICENSE TERMS");
    doc.moveDown(0.4);
    const termsRows = [
      `Composition Title: ${data.beatTitle}`,
      `Metadata: ${data.bpm} BPM  |  Key: ${data.musicalKey}  |  Genre: ${data.genre}`,
      `License Tier: ${data.tierType}`,
      `License Fee Paid: ${formatCurrency(data.amountPaidCents)}`,
      `Deliverables: ${tierInfo.deliverables}`,
      `Monetized Audio Stream Cap: ${data.streamLimit ? data.streamLimit.toLocaleString() : "Unlimited"}`,
      `License Term: ${data.termYears ? `${data.termYears} Year(s)` : "Perpetual"}`,
      `Expiration Date: ${data.licenseExpiresAt ? formatDate(data.licenseExpiresAt) : "Never (Perpetual)"}`,
    ];

    doc.font("Helvetica").fontSize(10.5).fillColor("#1A1A1A");
    for (const row of termsRows) {
      doc.text(`•  ${row}`);
      doc.moveDown(0.2);
    }

    doc.moveDown(0.8);

    // 3. Grant of Rights
    doc.font("Helvetica-Bold").fontSize(12).fillColor("#2E4036").text("3. GRANT OF RIGHTS");
    doc.moveDown(0.4);
    doc
      .font("Helvetica")
      .fontSize(10.5)
      .fillColor("#1A1A1A")
      .text(tierInfo.grantSummary, { lineGap: 3 });

    // 4. Conditional Prior-Lease Clause on Exclusive Purchases
    if (data.tierType === "EXCLUSIVE" && data.hasPriorActiveLeases) {
      doc.moveDown(1);
      doc
        .font("Helvetica-Bold")
        .fontSize(12)
        .fillColor("#CC5833")
        .text("4. SUBJECT TO PRIOR NON-EXCLUSIVE LICENSES");
      doc.moveDown(0.4);
      doc
        .font("Helvetica")
        .fontSize(10.5)
        .fillColor("#1A1A1A")
        .text(
          "This Exclusive Rights transfer is explicitly granted subject to existing, valid non-exclusive lease agreements executed prior to the Effective Date of this Agreement. Existing non-exclusive leaseholders retain their licensed rights strictly until their respective expiration dates, after which no renewals or new non-exclusive licenses may be issued.",
          { lineGap: 3 },
        );
    }

    doc.moveDown(1.4);
    doc.moveTo(56, doc.y).lineTo(556, doc.y).strokeColor("#D4D4D8").lineWidth(0.75).stroke();
    doc.moveDown(0.7);
    doc
      .font("Helvetica")
      .fontSize(9.5)
      .fillColor("#52525B")
      .text(
        `Digitally executed upon verified Stripe payment on Cadence. Both parties acknowledge binding acceptance under their legal identities listed above.`,
        { lineGap: 2 },
      );

    doc.end();
  });
}

export async function createAndStoreContractPdf(
  data: LicenseContractData,
): Promise<{ pdfS3Key: string }> {
  const pdfBuffer = await generateLicensePdfBuffer(data);
  const pdfS3Key = `contracts/${data.orderId}.pdf`;

  await uploadBufferToS3({
    key: pdfS3Key,
    body: pdfBuffer,
    contentType: "application/pdf",
  });

  return { pdfS3Key };
}
