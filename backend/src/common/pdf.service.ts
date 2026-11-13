import { Injectable } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit');

export interface CertificateData {
  studentName: string;
  courseTitle: string;
  certificateNumber: string;
  issueDate: string;
  verificationUrl?: string;
}

@Injectable()
export class PdfService {
  async generateCertificatePdf(data: CertificateData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        layout: 'landscape',
        size: 'A4',
        margins: { top: 40, bottom: 40, left: 40, right: 40 },
      });

      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const width = doc.page.width;
      const height = doc.page.height;

      // Outer Decorative Border (Dark Navy)
      doc
        .lineWidth(6)
        .strokeColor('#0f172a')
        .rect(20, 20, width - 40, height - 40)
        .stroke();

      // Inner Gold Border
      doc
        .lineWidth(2)
        .strokeColor('#d97706')
        .rect(28, 28, width - 56, height - 56)
        .stroke();

      // Subtle Corner Accents
      const accentSize = 25;
      const corners = [
        [32, 32],
        [width - 32 - accentSize, 32],
        [32, height - 32 - accentSize],
        [width - 32 - accentSize, height - 32 - accentSize],
      ];
      doc.fillColor('#d97706');
      corners.forEach(([x, y]) => {
        doc.rect(x, y, accentSize, accentSize).fill();
      });

      // Header: Institution Name
      doc
        .fillColor('#1e293b')
        .fontSize(20)
        .font('Helvetica-Bold')
        .text('HADESCORE LEARNING MANAGEMENT SYSTEM', 0, 75, {
          align: 'center',
          characterSpacing: 2,
        });

      // Certificate Title
      doc
        .fillColor('#d97706')
        .fontSize(32)
        .font('Helvetica-Bold')
        .text('CERTIFICATE OF COMPLETION', 0, 115, {
          align: 'center',
          characterSpacing: 3,
        });

      // Subtitle
      doc
        .fillColor('#64748b')
        .fontSize(14)
        .font('Helvetica')
        .text('THIS IS PROUDLY PRESENTED TO', 0, 175, {
          align: 'center',
          characterSpacing: 1.5,
        });

      // Recipient Name
      doc
        .fillColor('#0f172a')
        .fontSize(32)
        .font('Helvetica-Bold')
        .text(data.studentName.toUpperCase(), 0, 210, {
          align: 'center',
        });

      // Underline for name
      const nameWidth = Math.min(width - 200, 450);
      const startX = (width - nameWidth) / 2;
      doc
        .strokeColor('#cbd5e1')
        .lineWidth(1)
        .moveTo(startX, 255)
        .lineTo(startX + nameWidth, 255)
        .stroke();

      // Course Completion Text
      doc
        .fillColor('#475569')
        .fontSize(14)
        .font('Helvetica')
        .text(
          'for successfully demonstrating mastery and completing all requirements for the professional course',
          60,
          275,
          { align: 'center', width: width - 120 },
        );

      // Course Name
      doc
        .fillColor('#1e3a8a')
        .fontSize(22)
        .font('Helvetica-Bold')
        .text(`"${data.courseTitle}"`, 0, 315, {
          align: 'center',
        });

      // Issue Details
      doc
        .fillColor('#64748b')
        .fontSize(12)
        .font('Helvetica')
        .text(`Issued on: ${data.issueDate}`, 80, 410, { align: 'left' });

      doc
        .fillColor('#64748b')
        .fontSize(12)
        .font('Helvetica')
        .text(`Certificate ID: ${data.certificateNumber}`, 0, 410, {
          align: 'right',
          indent: 80,
        });

      // Signature Lines
      const sigY = 465;
      doc.lineWidth(1).strokeColor('#94a3b8');

      // Left Signature
      doc.moveTo(100, sigY).lineTo(280, sigY).stroke();
      doc
        .fillColor('#334155')
        .fontSize(11)
        .font('Helvetica-Bold')
        .text('Director of Academic Affairs', 100, sigY + 8, {
          width: 180,
          align: 'center',
        });

      // Right Signature
      doc.moveTo(width - 280, sigY).lineTo(width - 100, sigY).stroke();
      doc
        .fillColor('#334155')
        .fontSize(11)
        .font('Helvetica-Bold')
        .text('Hadescore LMS Authority', width - 280, sigY + 8, {
          width: 180,
          align: 'center',
        });

      // Verification footer
      const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const verifyUrl =
        data.verificationUrl ||
        `${baseUrl}/verify-certificate/${data.certificateNumber}`;
      doc
        .fillColor('#94a3b8')
        .fontSize(9)
        .font('Helvetica')
        .text(`Verify authenticity: ${verifyUrl}`, 0, height - 50, {
          align: 'center',
        });

      doc.end();
    });
  }
}
