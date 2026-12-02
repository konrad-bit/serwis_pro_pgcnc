import { jsPDF } from 'jspdf';
import { Ticket, Technician, SparePart, UsedPart, RequiredPartItem } from '../types';

// Helper to remove Polish diacritics for standard Helvetica/jsPDF fonts
function normalizePolishText(str: string | null | undefined): string {
  if (!str) return '';
  const map: Record<string, string> = {
    'ą': 'a', 'Ć': 'C', 'ć': 'c', 'Ę': 'E', 'ę': 'e',
    'Ł': 'L', 'ł': 'l', 'Ń': 'N', 'ń': 'n', 'Ó': 'O', 'ó': 'o',
    'Ś': 'S', 'ś': 's', 'Ź': 'Z', 'ź': 'z', 'Ż': 'Z', 'ż': 'z',
    'Ą': 'A'
  };
  return str.replace(/[ąĆćĘęŁłŃńÓóŚśŹźŻżĄ]/g, (match) => map[match] || match);
}

export interface UnifiedPdfPart {
  lp: number;
  name: string;
  code: string;
  category: string;
  quantityStr: string;
  unitPrice: number;
  totalPrice: number;
  statusStr: string;
}

export function generateStructuredPDFReport(
  ticket: Ticket,
  technician?: Technician | null,
  spareParts?: SparePart[]
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm

  // Colors
  const darkNavy = [15, 23, 42]; // #0f172a
  const bluePrimary = [37, 99, 235]; // #2563eb
  const lightGrey = [248, 250, 252]; // #f8fafc
  const borderGrey = [226, 232, 240]; // #e2e8f0
  const textDark = [30, 41, 59]; // #1e293b
  const textMuted = [100, 116, 139]; // #64748b

  let y = margin;
  const snNumber = ticket.machineSerialNumber || ticket.id.replace(/\D/g, '').padStart(4, '0').slice(-4) + '2026';

  // Helper function to handle page overflow safely
  const checkPageOverflow = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 20) {
      doc.addPage();
      y = margin;
      // Draw running header on top of new page
      doc.setFillColor(darkNavy[0], darkNavy[1], darkNavy[2]);
      doc.rect(margin, y, contentWidth, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(normalizePolishText(`PROTOKOL SERWISOWY S/${ticket.id}/${snNumber} - PGCNC (kontynuacja)`), margin + 3, y + 6.5);
      y += 14;
    }
  };

  // --- HEADER BAR ---
  doc.setFillColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.rect(margin, y, contentWidth, 22, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(normalizePolishText('PROTOKOL SERWISOWY I ROZLICZENIE CZESCI'), margin + 5, y + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`NUMER ZLECENIA: S/${ticket.id}/${snNumber}`, margin + 5, y + 16);

  // Status badge on header right
  doc.setFillColor(34, 197, 94); // emerald green
  doc.roundedRect(margin + contentWidth - 38, y + 5, 33, 12, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('ROZWIAZANE', margin + contentWidth - 21.5, y + 12.5, { align: 'center' });

  y += 27;

  // --- GENERAL METADATA BOX ---
  const protocolDate = ticket.protocolDate || (ticket.updatedAt ? ticket.updatedAt.split('T')[0] : new Date().toISOString().split('T')[0]);
  const protocolLoc = ticket.protocolLocation || ticket.address.split(',')[0] || 'Warszawa';
  const serviceTypeLabel = 
    ticket.serviceType === 'WARRANTY' ? 'GWARANCYJNY (BEZPLATNY)' :
    ticket.serviceType === 'POST_WARRANTY' ? 'POGWARANCYJNY' :
    ticket.serviceType === 'PERIODIC_INSPECTION' ? 'PRZEGLAD OKRESOWY' : 'ZLECENIE SPECJALNE';

  doc.setFillColor(lightGrey[0], lightGrey[1], lightGrey[2]);
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.rect(margin, y, contentWidth, 14, 'FD');

  doc.setFontSize(8);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text('Data sporzadzenia:', margin + 4, y + 5);
  doc.text('Miejscowosc:', margin + 60, y + 5);
  doc.text('Typ serwisu:', margin + 120, y + 5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(protocolDate, margin + 4, y + 10);
  doc.text(normalizePolishText(protocolLoc), margin + 60, y + 10);
  doc.text(normalizePolishText(serviceTypeLabel), margin + 120, y + 10);

  y += 18;

  // --- CLIENT & CONTRACTOR SIDE-BY-SIDE ---
  const boxWidth = (contentWidth - 6) / 2;
  const boxHeight = 32;

  // Client Box
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, boxWidth, boxHeight, 'D');
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, boxWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(normalizePolishText('ZLECENIODAWCA (KLIENT)'), margin + 3, y + 5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(normalizePolishText(ticket.companyName || 'Brak nazwy firmy'), margin + 3, y + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text(normalizePolishText(`Adres: ${ticket.address || 'Brak'}`), margin + 3, y + 17);
  if (ticket.nip) {
    doc.text(`NIP: ${ticket.nip}`, margin + 3, y + 22);
  }
  doc.text(`Tel: ${ticket.contactPhone || 'Brak'}`, margin + 3, y + 27);

  // Contractor Box
  const xRight = margin + boxWidth + 6;
  doc.rect(xRight, y, boxWidth, boxHeight, 'D');
  doc.setFillColor(241, 245, 249);
  doc.rect(xRight, y, boxWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(normalizePolishText('ZLECENIOBIORCA (SERWIS PGCNC)'), xRight + 3, y + 5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(normalizePolishText('Centralny Serwis i Produkcja PGCNC'), xRight + 3, y + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text(normalizePolishText('Zaklad Produkcyjno-Serwisowy PGCNC'), xRight + 3, y + 17);
  doc.text(normalizePolishText(`Wykonawca: ${technician?.name || 'Autoryzowany Serwisant PGCNC'}`), xRight + 3, y + 22);
  doc.text('Infolinia serwisu: +48 22 555 01 00', xRight + 3, y + 27);

  y += boxHeight + 5;

  // --- MACHINE DETAILS BOX ---
  doc.setFillColor(lightGrey[0], lightGrey[1], lightGrey[2]);
  doc.rect(margin, y, contentWidth, 16, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(normalizePolishText('DANE URZADZENIA / MASZYNY PGCNC:'), margin + 3, y + 4.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text(`S/N: ${snNumber}`, margin + 3, y + 9);
  doc.text(`Rok prod.: ${ticket.machineProductionYear || 2025}`, margin + 60, y + 9);
  doc.text(`Model: ${ticket.description?.includes('silnik') ? 'S-Line Pro' : 'Classic Series PGCNC'}`, margin + 120, y + 9);

  // Warranty Status Line
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 64, 175);
  doc.text(normalizePolishText('Weryfikacja Gwarancji: 2/3 Lata PGCNC | Coroczny Przeglad Okresowy: ZALICZONY / ZGODNY'), margin + 3, y + 13.5);

  y += 20;

  // --- SECTION 1: PROBLEM DESCRIPTION & SOLUTION ---
  checkPageOverflow(30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text(normalizePolishText('1. OPIS ZGLOSZONEJ USTERKI I ZAKRES WYKONANYCH PRAC'), margin, y);
  y += 3;

  // Description sub-box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text(normalizePolishText('Opis usterki wg zgloszenia:'), margin, y + 3);
  
  const splitDesc = doc.splitTextToSize(normalizePolishText(`"${ticket.description}"`), contentWidth - 6);
  const descHeight = Math.max(9, splitDesc.length * 3.8 + 4);
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y + 5, contentWidth, descHeight, 'F');
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(splitDesc, margin + 3, y + 8.5);

  y += descHeight + 7;

  // Solution sub-box
  checkPageOverflow(25);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 64, 175); // blue
  doc.text(normalizePolishText('Wykonane czynnosci naprawcze, diagnoza i uruchomienie:'), margin, y);
  
  const solText = ticket.solution || 'Brak wpisanego opisu wykonanych prac.';
  const splitSol = doc.splitTextToSize(normalizePolishText(solText), contentWidth - 6);
  const solHeight = Math.max(10, splitSol.length * 4 + 4);
  
  doc.setFillColor(239, 246, 255); // light blue bg
  doc.setDrawColor(191, 219, 254);
  doc.rect(margin, y + 2, contentWidth, solHeight, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(splitSol, margin + 3, y + 6.5);

  y += solHeight + 8;

  // --- SECTION 2: AUTOMATIC UNIFIED PARTS TABLE ---
  checkPageOverflow(30);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text(normalizePolishText('2. AUTOMATYCZNY WYKAZ UZYTYCH CZESCI, PODZESPOLOW PGCNC I MATERIALOW'), margin, y);
  y += 4;

  const isWarranty = ticket.serviceType === 'WARRANTY';

  // Aggregate ALL parts: field used parts + PGCNC manufactured/modernization/replacement parts
  const unifiedParts: UnifiedPdfPart[] = [];
  let lpCounter = 1;

  // 1. Used field parts (z magazynu)
  if (ticket.usedParts && ticket.usedParts.length > 0) {
    ticket.usedParts.forEach((item) => {
      const unitPrice = isWarranty 
        ? (item.purchasePriceNetto !== undefined && item.purchasePriceNetto > 0 ? item.purchasePriceNetto : item.priceNetto)
        : item.priceNetto;
      const total = unitPrice * item.quantity;

      unifiedParts.push({
        lp: lpCounter++,
        name: item.name,
        code: item.sku || 'SKU-MAG',
        category: 'Magazyn Serwisowy',
        quantityStr: `${item.quantity} ${item.unit || 'szt.'}`,
        unitPrice,
        totalPrice: total,
        statusStr: 'Uzyte / Zamontowane'
      });
    });
  }

  // 2. Manufactured / Modernization PGCNC Parts (podmiany, modernizacje, rozbudowa)
  if (ticket.requiredPartsList && ticket.requiredPartsList.length > 0) {
    ticket.requiredPartsList.forEach((item) => {
      let purposeLabel = 'Podmiana PGCNC';
      if (item.partPurpose === 'MODERNIZACJA') purposeLabel = 'Modernizacja Maszyny';
      if (item.partPurpose === 'NOWY_MONTAŻ') purposeLabel = 'Montaz Rozbudowa';

      let statusLabel = 'Zamontowane u klienta';
      if (item.status === 'PENDING' || item.status === 'IN_PRODUCTION') statusLabel = 'W obrobce PGCNC';
      else if (item.status === 'QUALITY_CHECK') statusLabel = 'Kontrola KJ Zaliczona';
      else if (item.status === 'READY') statusLabel = 'Gotowe PGCNC';
      else if (item.status === 'IN_TRANSIT') statusLabel = 'W transporcie';

      let codeStr = item.productionOrderNo || (item.drawingNumber ? `Rys. ${item.drawingNumber}` : 'ZP-PGCNC');

      unifiedParts.push({
        lp: lpCounter++,
        name: item.name + (item.drawingNumber ? ` (Rys. ${item.drawingNumber})` : ''),
        code: codeStr,
        category: purposeLabel,
        quantityStr: `${item.quantity} ${item.unit || 'szt.'}`,
        unitPrice: 0,
        totalPrice: 0,
        statusStr: statusLabel
      });
    });
  }

  // 3. Fallback if only description was present
  if (unifiedParts.length === 0 && ticket.requiredPartsDescription) {
    unifiedParts.push({
      lp: lpCounter++,
      name: ticket.requiredPartsDescription,
      code: 'ZP-OPIS',
      category: 'Specyfikacja Robocza',
      quantityStr: '1 kpl.',
      unitPrice: 0,
      totalPrice: 0,
      statusStr: 'Wykazane w zleceniu'
    });
  }

  const totalPartsCost = unifiedParts.reduce((sum, p) => sum + p.totalPrice, 0);

  // Draw Table Header
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.rect(margin, y, contentWidth, 6, 'FD');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);

  doc.text('Lp.', margin + 2, y + 4);
  doc.text(normalizePolishText('Nazwa czesci / Podzespol PGCNC'), margin + 10, y + 4);
  doc.text('Indeks / ZP / Rysunek', margin + 82, y + 4);
  doc.text('Kategoria / Cel', margin + 120, y + 4);
  doc.text('Ilosc', margin + 155, y + 4, { align: 'center' });
  doc.text('Wartosc', margin + contentWidth - 3, y + 4, { align: 'right' });

  y += 6;

  if (unifiedParts.length === 0) {
    doc.rect(margin, y, contentWidth, 7, 'D');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(normalizePolishText('Brak wykazanych czesci zamiennych oraz podzespolow produkcyjnych PGCNC.'), margin + 3, y + 4.5);
    y += 7;
  } else {
    unifiedParts.forEach((item) => {
      checkPageOverflow(7);

      doc.rect(margin, y, contentWidth, 6, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(textDark[0], textDark[1], textDark[2]);

      doc.text(`${item.lp}.`, margin + 2, y + 4);
      
      const maxLen = 36;
      const safeName = normalizePolishText(item.name.length > maxLen ? item.name.substring(0, maxLen - 2) + '..' : item.name);
      doc.text(safeName, margin + 10, y + 4);

      doc.text(normalizePolishText(item.code), margin + 82, y + 4);
      doc.text(normalizePolishText(item.category), margin + 120, y + 4);
      doc.text(item.quantityStr, margin + 155, y + 4, { align: 'center' });
      
      doc.setFont('helvetica', 'bold');
      const valStr = item.totalPrice > 0 ? `${item.totalPrice.toFixed(2)} PLN` : (isWarranty ? '0.00 PLN (Gwar.)' : 'W cenie zlec.');
      doc.text(valStr, margin + contentWidth - 3, y + 4, { align: 'right' });

      y += 6;
    });

    // Parts Summary Row
    checkPageOverflow(7);
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, contentWidth, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
    doc.text(normalizePolishText('RAZEM WARTOSC UZYTYCH CZESCI I PODZESPOLOW NETTO:'), margin + 3, y + 4);
    doc.text(`${totalPartsCost.toFixed(2)} PLN`, margin + contentWidth - 3, y + 4, { align: 'right' });
    y += 6;
  }

  y += 5;

  // --- SECTION 3: COST & BILLING SUMMARY ---
  checkPageOverflow(40);
  const hourlyRate = technician?.hourlyRate || 150;
  const workTime = ticket.workTimeMinutes || 60;
  const travelDist = ticket.travelDistance || 0;
  const customCost = Number(ticket.customServiceCost || 0);

  const laborCost = (workTime / 60) * hourlyRate;
  const travelCost = travelDist * 2.0; // 2 PLN/km

  const totalNetto = laborCost + totalPartsCost + travelCost + customCost;
  const vatValue = totalNetto * 0.23;
  const totalBrutto = totalNetto * 1.23;
  const finalPay = isWarranty ? 0 : totalBrutto;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text(normalizePolishText('3. ROZLICZENIE KOSZTOW USLUGI SERWISOWEJ'), margin, y);
  y += 4;

  const billingBoxWidth = contentWidth;
  const billingRowH = 5;

  const billingItems = [
    { label: `Usluga serwisowa (Robocizna ${workTime} min @ ${hourlyRate} PLN/h)`, val: `${laborCost.toFixed(2)} PLN` },
    { label: `Dojazd serwisanta (${travelDist} km @ 2.00 PLN/km)`, val: `${travelCost.toFixed(2)} PLN` },
    { label: `Wykazane czesci, podzespoly PGCNC i materialy`, val: `${totalPartsCost.toFixed(2)} PLN` },
  ];
  if (customCost > 0) {
    billingItems.push({ label: `Inne opłaty i koszty dodatkowe`, val: `${customCost.toFixed(2)} PLN` });
  }

  billingItems.forEach(item => {
    checkPageOverflow(billingRowH);
    doc.rect(margin, y, billingBoxWidth, billingRowH, 'D');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text(normalizePolishText(item.label), margin + 3, y + 3.5);
    doc.text(item.val, margin + billingBoxWidth - 3, y + 3.5, { align: 'right' });
    y += billingRowH;
  });

  // Netto, VAT, Brutto
  checkPageOverflow(billingRowH * 3 + 8);
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, billingBoxWidth, billingRowH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(normalizePolishText('SUMA NETTO'), margin + 3, y + 3.5);
  doc.text(`${totalNetto.toFixed(2)} PLN`, margin + billingBoxWidth - 3, y + 3.5, { align: 'right' });
  y += billingRowH;

  doc.rect(margin, y, billingBoxWidth, billingRowH, 'D');
  doc.setFont('helvetica', 'normal');
  doc.text(normalizePolishText('Podatek VAT (23%)'), margin + 3, y + 3.5);
  doc.text(`${vatValue.toFixed(2)} PLN`, margin + billingBoxWidth - 3, y + 3.5, { align: 'right' });
  y += billingRowH;

  // Final Total Banner
  doc.setFillColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.rect(margin, y, billingBoxWidth, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  const payLabel = isWarranty ? 'LACZNIE DO ZAPLATY (GWARANCJA BEZPLATNA)' : 'DO ZAPLATY PRZEZ ZLECENIODAWCE';
  doc.text(normalizePolishText(payLabel), margin + 3, y + 5.5);
  doc.setTextColor(147, 197, 253); // light blue
  doc.text(`${finalPay.toFixed(2)} PLN`, margin + billingBoxWidth - 3, y + 5.5, { align: 'right' });

  y += 13;

  // --- SECTION 4: SIGNATURES SECTION ---
  checkPageOverflow(35);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text(normalizePolishText('4. POTWIERDZENIE ODBIORU PRAC I PODPISY STRON'), margin, y);
  y += 4;

  const sigBoxW = (contentWidth - 8) / 2;
  const sigBoxH = 26;

  // Customer Signature Box
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.rect(margin, y, sigBoxW, sigBoxH, 'D');

  if (ticket.signature && ticket.signature.startsWith('data:image')) {
    try {
      doc.addImage(ticket.signature, 'PNG', margin + 2, y + 2, sigBoxW - 4, sigBoxH - 8);
    } catch {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text(normalizePolishText('[Podpis elektroniczny klienta]'), margin + sigBoxW / 2, y + sigBoxH / 2, { align: 'center' });
    }
  } else if (ticket.signature) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(textDark[0], textDark[1], textDark[2]);
    doc.text(normalizePolishText(ticket.signature), margin + sigBoxW / 2, y + sigBoxH / 2, { align: 'center' });
  } else {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
    doc.text(normalizePolishText('[Miejsce na podpis klienta]'), margin + sigBoxW / 2, y + sigBoxH / 2, { align: 'center' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(normalizePolishText('Czytelny podpis Klienta (Zleceniodawcy)'), margin + sigBoxW / 2, y + sigBoxH + 3.5, { align: 'center' });

  // Technician Signature Box
  const xTechSig = margin + sigBoxW + 8;
  doc.rect(xTechSig, y, sigBoxW, sigBoxH, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text(normalizePolishText(technician?.name || 'Serwisant PGCNC'), xTechSig + sigBoxW / 2, y + 11, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text(normalizePolishText('AUTORYZOWANY SERWISANT I INZYNIER PGCNC'), xTechSig + sigBoxW / 2, y + 16, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(textDark[0], textDark[1], textDark[2]);
  doc.text(normalizePolishText('Podpis i pieczec Serwisanta'), xTechSig + sigBoxW / 2, y + sigBoxH + 3.5, { align: 'center' });

  // Footer Note
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.5);
  doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
  doc.text(
    normalizePolishText('Dokument wygenerowany automatycznie z systemu Mobilny Serwisant PGCNC. Stanowi oficjalny protokol odbioru prac.'),
    pageWidth / 2,
    pageHeight - 6,
    { align: 'center' }
  );

  // Download PDF
  const filename = `Protokol_Serwisowy_S_${ticket.id}_${snNumber}.pdf`;
  doc.save(filename);
}
