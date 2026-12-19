import fs from 'fs/promises';
import path from 'path';
import { RenderPlacementTermsPdfInput } from '../../application/ports/IPlacementTermsPdfGenerator';

interface CachedPlacementAssets {
  regularFontBase64: string;
  boldFontBase64: string;
  italicFontBase64: string;
  backgroundBase64: string;
}

let cachedAssets: CachedPlacementAssets | null = null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function loadAssets(assetsRoot: string): Promise<CachedPlacementAssets> {
  if (cachedAssets) {
    return cachedAssets;
  }

  const [regular, bold, italic, background] = await Promise.all([
    fs.readFile(path.join(assetsRoot, 'certificates', 'fonts', 'Montserrat-Regular.ttf')),
    fs.readFile(path.join(assetsRoot, 'certificates', 'fonts', 'Montserrat-Bold.ttf')),
    fs.readFile(path.join(assetsRoot, 'certificates', 'fonts', 'Montserrat-Italic.ttf')),
    fs.readFile(path.join(assetsRoot, 'placement', 'offerletter-template-p2.jpg')),
  ]);

  cachedAssets = {
    regularFontBase64: regular.toString('base64'),
    boldFontBase64: bold.toString('base64'),
    italicFontBase64: italic.toString('base64'),
    backgroundBase64: background.toString('base64'),
  };

  return cachedAssets;
}

export async function renderPlacementTermsHtml(
  input: RenderPlacementTermsPdfInput,
  assetsRoot: string = path.resolve(process.cwd(), 'assets')
): Promise<string> {
  const assets = await loadAssets(assetsRoot);
  const studentName = escapeHtml(input.studentFullName || 'Student');
  const placementType = escapeHtml(input.placementTypeName);
  const dateFormatted = escapeHtml(input.dateFormatted);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Terms and Conditions - ${placementType}</title>
  <style>
    @font-face {
      font-family: 'Montserrat';
      src: url('data:font/ttf;base64,${assets.regularFontBase64}') format('truetype');
      font-weight: normal;
      font-style: normal;
    }
    @font-face {
      font-family: 'Montserrat';
      src: url('data:font/ttf;base64,${assets.boldFontBase64}') format('truetype');
      font-weight: bold;
      font-style: normal;
    }
    @font-face {
      font-family: 'Montserrat';
      src: url('data:font/ttf;base64,${assets.italicFontBase64}') format('truetype');
      font-weight: normal;
      font-style: italic;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    @page { size: A4; margin: 0; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Montserrat', Arial, sans-serif;
      width: 210mm;
      height: 297mm;
    }
    .page {
      width: 210mm;
      height: 297mm;
      position: relative;
      overflow: hidden;
    }
    .background-image {
      position: absolute;
      top: 0;
      left: 0;
      width: 210mm;
      height: 297mm;
      z-index: 1;
    }
    .content-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: 85%;
      height: 100%;
      z-index: 2;
      padding: 120px 80px 60px 80px;
    }
    .date {
      text-align: right;
      margin-bottom: 16px;
      font-size: 10pt;
    }
    .content {
      font-size: 9pt;
      line-height: 1.35;
    }
    .content p {
      margin-bottom: 12px;
      text-align: justify;
    }
    .signature-section {
      margin-top: 28px;
      font-size: 10pt;
    }
    .signature-line {
      margin-top: 36px;
      padding-top: 5px;
    }
  </style>
</head>
<body>
  <div class="page">
    <img src="data:image/jpeg;base64,${assets.backgroundBase64}" alt="Terms Background" class="background-image">
    <div class="content-overlay">
      <div class="date">${dateFormatted}</div>
      <div class="content">
        <p><strong>Dear</strong> ${studentName},</p>
        <p>Please read the following <strong>Terms and Conditions</strong> carefully. These guidelines must be strictly followed while attending interviews arranged through the Placement Department.</p>
        <p><strong>Terms and Conditions:</strong></p>
        <p><strong>1. Job Location</strong><br>The job location will be informed prior to the interview. Interns are expected to be flexible and accept the location assigned by the company.</p>
        <p><strong>2. Salary Package</strong><br>The salary package will be as per company standards and will be communicated before the interview process. No changes will be entertained after confirmation.</p>
        <p><strong>3. Interview Attempt Limit</strong><br>Each intern is permitted a maximum of three (3) interview attempts through the Placement Cell. Failure to attend an interview without prior intimation will be counted as one interview attempt.</p>
        <p><strong>4. Mandatory Interview Attendance</strong><br>Attendance is compulsory for all online and offline interviews scheduled by the Placement Cell. Absence without valid reason or prior approval may result in disqualification from further placement support.</p>
        <p><strong>5. Intern Responsibilities</strong><br>Be available on the scheduled interview date and time<br>Ensure stable internet connectivity for online interviews<br>Reach the interview venue on time for offline interviews<br>Maintain professional behavior and discipline throughout the interview process</p>
        <p><strong>6. Compliance</strong><br>Non-adherence to the above terms and conditions may lead to cancellation of placement support without prior notice.</p>
        <p>By participating in the placement process, interns acknowledge and agree to abide by the above terms and conditions.</p>
      </div>
      <div class="signature-section">
        <div class="signature-line">
          Best Regards,<br>
          <strong>Swathi S Sajeev</strong><br>
          <strong>Sr. Placement Officer</strong><br>
          <strong>+91 9895005698</strong>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

