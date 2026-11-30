import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export interface CertificateData {
  studentName: string;
  courseTitle: string;
  projectTitle?: string;
  internshipRole?: string;
  certificateNumber: string;
  issueDate?: string;
  startDate?: string;
  endDate?: string;
  verificationUrl?: string;
  certificateType?: 'COURSE' | 'PROJECT' | 'INTERNSHIP';
}

@Injectable()
export class PdfService {
  private readonly logger = new Logger(PdfService.name);

  private resolveTemplatePath(type: 'COURSE' | 'PROJECT' | 'INTERNSHIP'): string {
    const filenameMap = {
      COURSE: 'course_completion.pdf',
      INTERNSHIP: 'internship_completion.pdf',
      PROJECT: 'project_completion.pdf',
    };
    const filename = filenameMap[type] || 'course_completion.pdf';

    const candidates = [
      path.resolve(process.cwd(), 'assets/certificates', filename),
      path.resolve(process.cwd(), 'LMS/backend/assets/certificates', filename),
      path.resolve(process.cwd(), 'backend/assets/certificates', filename),
      path.resolve(__dirname, '../../assets/certificates', filename),
      path.resolve(__dirname, '../../../assets/certificates', filename),
      path.resolve(process.cwd(), filename.toUpperCase().replace('_', ' ')),
      path.resolve(process.cwd(), 'LMS', filename.toUpperCase().replace('_', ' ')),
      path.resolve(process.cwd(), 'certificate_templates', filename.toUpperCase().replace('_', ' ')),
      path.resolve(process.cwd(), 'LMS/certificate_templates', filename.toUpperCase().replace('_', ' ')),
      path.resolve(process.cwd(), '../certificate_templates', filename.toUpperCase().replace('_', ' ')),
    ];

    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return p;
      }
    }

    throw new Error(`Certificate template not found for type: ${type}. Searched paths: ${candidates.join(', ')}`);
  }

  private formatDateString(dateStr?: string): string {
    if (!dateStr) {
      const now = new Date();
      return now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    const trimmed = String(dateStr).trim();
    if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/.test(trimmed)) {
      return trimmed;
    }
    const parts = trimmed.split(/[-T ]/);
    if (parts.length >= 3 && parts[0].length === 4) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(year, month, day);
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  async generateCertificatePdf(data: CertificateData): Promise<Buffer> {
    const certType = data.certificateType || 'COURSE';
    const templatePath = this.resolveTemplatePath(certType);
    this.logger.log(`Generating Certificate [${certType}] using template: ${templatePath}`);

    const templateBytes = fs.readFileSync(templatePath);
    const pdfDoc = await PDFDocument.load(templateBytes);
    const pages = pdfDoc.getPages();
    const page = pages[0];
    const { width } = page.getSize();

    // Dynamically strip the template's placeholder paragraph text (BT #5 through #9) from the content stream
    // This leaves the Hadescore background watermark 100% visible and pristine with ZERO white masking box!
    try {
      const stream = pdfDoc.context.lookup(page.node.Contents()) as any;
      if (stream && stream.getContents) {
        const decompressed = zlib.inflateSync(stream.getContents());
        const str = decompressed.toString('latin1');
        const parts = str.split(/(BT[\s\S]*?ET)/g);
        let btIndex = 0;
        const newParts: string[] = [];
        for (const part of parts) {
          if (part.startsWith('BT') && part.endsWith('ET')) {
            if (btIndex >= 5 && btIndex <= 9) {
              // Strip paragraph lines
            } else {
              newParts.push(part);
            }
            btIndex++;
          } else {
            newParts.push(part);
          }
        }
        stream.contents = zlib.deflateSync(Buffer.from(newParts.join(''), 'latin1'));
      }
    } catch (e: any) {
      this.logger.warn(`Could not dynamically strip placeholder text: ${e.message}`);
    }

    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const timesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

    // 1. Draw Student Name sitting cleanly right on top of the Y=284 underline
    const rawName = (data.studentName || 'STUDENT').trim();
    const studentName = rawName.toUpperCase();
    const nameFontSize = studentName.length > 25 ? 26 : studentName.length > 20 ? 28 : 32;
    const nameWidth = timesBold.widthOfTextAtSize(studentName, nameFontSize);
    const nameX = (width - nameWidth) / 2;
    const nameY = 296; // Sitting right on the line at Y=284

    page.drawText(studentName, {
      x: nameX,
      y: nameY,
      size: nameFontSize,
      font: timesBold,
      color: rgb(0.06, 0.09, 0.16), // #0f172a
    });

    const bodyFontSize = 13;
    const textColor = rgb(0.12, 0.15, 0.2); // Dark slate

    // Helper to center a line composed of mixed regular/bold segments
    const drawMixedLine = (segments: Array<{ text: string; font: any }>, yPos: number) => {
      let totalLineWidth = 0;
      for (const seg of segments) {
        totalLineWidth += seg.font.widthOfTextAtSize(seg.text, bodyFontSize);
      }
      let curX = (width - totalLineWidth) / 2;
      for (const seg of segments) {
        page.drawText(seg.text, {
          x: curX,
          y: yPos,
          size: bodyFontSize,
          font: seg.font,
          color: textColor,
        });
        curX += seg.font.widthOfTextAtSize(seg.text, bodyFontSize);
      }
    };

    const formattedStartDate = this.formatDateString(data.startDate);
    const formattedEndDate = this.formatDateString(data.endDate);

    if (certType === 'PROJECT') {
      const projTitle = data.projectTitle || data.courseTitle || 'Capstone Architecture';
      drawMixedLine([
        { text: 'has successfully completed the ', font: helvetica },
        { text: projTitle, font: helveticaBold },
        { text: ' project at Hadescore Private', font: helvetica },
      ], 252);

      drawMixedLine([
        { text: 'Limited.', font: helvetica },
      ], 234);

      drawMixedLine([
        { text: 'During the project, the candidate demonstrated active participation, fulfilled the', font: helvetica },
      ], 216);

      drawMixedLine([
        { text: 'assigned responsibilities, and effectively applied relevant knowledge and practical', font: helvetica },
      ], 198);

      drawMixedLine([
        { text: 'skills in the respective domain.', font: helvetica },
      ], 180);
    } else if (certType === 'INTERNSHIP') {
      const roleTitle = data.internshipRole || data.courseTitle || 'Engineering Internship';
      drawMixedLine([
        { text: 'has successfully completed an internship in ', font: helvetica },
        { text: roleTitle, font: helveticaBold },
        { text: ' at Hadescore Private', font: helvetica },
      ], 252);

      drawMixedLine([
        { text: 'Limited, from ', font: helvetica },
        { text: formattedStartDate, font: helveticaBold },
        { text: ' to ', font: helvetica },
        { text: `${formattedEndDate}.`, font: helveticaBold },
      ], 234);

      drawMixedLine([
        { text: 'During the internship period, the candidate actively participated in assigned activities, completed', font: helvetica },
      ], 216);

      drawMixedLine([
        { text: 'the designated tasks, and gained practical knowledge and professional experience in the', font: helvetica },
      ], 198);

      drawMixedLine([
        { text: 'respective domain.', font: helvetica },
      ], 180);
    } else {
      // Course Completion
      const courseTitle = data.courseTitle || 'Professional Certification Course';
      drawMixedLine([
        { text: 'has successfully completed the ', font: helvetica },
        { text: courseTitle, font: helveticaBold },
        { text: ' course offered by Hadescore', font: helvetica },
      ], 252);

      drawMixedLine([
        { text: 'Private Limited, from ', font: helvetica },
        { text: formattedStartDate, font: helveticaBold },
        { text: ' to ', font: helvetica },
        { text: `${formattedEndDate}.`, font: helveticaBold },
      ], 234);

      drawMixedLine([
        { text: 'During the course period, the candidate actively participated in the learning sessions,', font: helvetica },
      ], 216);

      drawMixedLine([
        { text: 'completed the assigned assessments and activities, and gained relevant knowledge and', font: helvetica },
      ], 198);

      drawMixedLine([
        { text: 'skills in the respective domain.', font: helvetica },
      ], 180);
    }

    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }
}
