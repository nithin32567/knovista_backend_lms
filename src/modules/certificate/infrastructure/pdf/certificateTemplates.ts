import fs from 'fs/promises';
import path from 'path';
import { RenderCertificatePdfInput } from '../../application/ports/ICertificatePdfGenerator';

type TemplateKind = 'pursuing' | 'completion' | 'default';

interface CachedCertificateAssets {
  regularFontBase64: string;
  boldFontBase64: string;
  italicFontBase64: string;
  backgrounds: Record<TemplateKind, string>;
}

let cachedAssets: CachedCertificateAssets | null = null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveTemplateKind(typeName: string): TemplateKind {
  const lower = typeName.toLowerCase();
  if (lower.includes('pursuing') || lower.includes('ongoing')) {
    return 'pursuing';
  }
  if (lower.includes('internship') || lower.includes('complete')) {
    if (lower.includes('course') && !lower.includes('internship')) {
      return 'completion';
    }
    return 'default';
  }
  if (lower.includes('course')) {
    return 'completion';
  }
  return 'default';
}

function getPronouns(gender: string | null): {
  pronoun: string;
  heShe: string;
  pronoun2: string;
} {
  const normalized = (gender ?? '').trim().toLowerCase();
  if (normalized === 'male' || normalized === 'm') {
    return { pronoun: 'his', heShe: 'he', pronoun2: 'him' };
  }
  if (normalized === 'female' || normalized === 'f') {
    return { pronoun: 'her', heShe: 'she', pronoun2: 'her' };
  }
  return { pronoun: 'his/her', heShe: 'he/she', pronoun2: 'him/her' };
}

function getArticle(word: string): string {
  const trimmed = word.trim();
  if (/^(hour|honest|honor)/i.test(trimmed)) {
    return 'an';
  }
  if (/^(uni|use|user|useful)/i.test(trimmed)) {
    return 'a';
  }
  const firstLetter = trimmed.slice(0, 1).toLowerCase();
  return ['a', 'e', 'i', 'o', 'u'].includes(firstLetter) ? 'an' : 'a';
}

function formatDayMonthYear(date: Date | null): string {
  if (!date) {
    return '-';
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function formatShortMonthDate(date: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(date.getDate()).padStart(2, '0');
  const month = months[date.getMonth()] ?? 'Jan';
  return `${day} ${month} ${date.getFullYear()}`;
}

async function loadAssets(assetsDir: string): Promise<CachedCertificateAssets> {
  if (cachedAssets) {
    return cachedAssets;
  }

  const [regular, bold, italic, defaultBg, pursuingBg, completionBg] =
    await Promise.all([
      fs.readFile(path.join(assetsDir, 'fonts', 'Montserrat-Regular.ttf')),
      fs.readFile(path.join(assetsDir, 'fonts', 'Montserrat-Bold.ttf')),
      fs.readFile(path.join(assetsDir, 'fonts', 'Montserrat-Italic.ttf')),
      fs.readFile(path.join(assetsDir, 'internship_certificate_template.jpg')),
      fs.readFile(path.join(assetsDir, 'pursuing_certificate_template.jpg')),
      fs.readFile(path.join(assetsDir, 'course_completion_certificate_template.jpg')),
    ]);

  cachedAssets = {
    regularFontBase64: regular.toString('base64'),
    boldFontBase64: bold.toString('base64'),
    italicFontBase64: italic.toString('base64'),
    backgrounds: {
      default: defaultBg.toString('base64'),
      pursuing: pursuingBg.toString('base64'),
      completion: completionBg.toString('base64'),
    },
  };

  return cachedAssets;
}

function buildFontFaceCss(assets: CachedCertificateAssets): string {
  return `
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
  `;
}

export async function renderCertificateHtml(
  input: RenderCertificatePdfInput,
  assetsDir: string = path.resolve(process.cwd(), 'assets', 'certificates')
): Promise<string> {
  const assets = await loadAssets(assetsDir);
  const templateKind = resolveTemplateKind(input.certificateTypeName);
  const backgroundBase64 = assets.backgrounds[templateKind];
  const pronouns = getPronouns(input.studentGender);
  const fullName = escapeHtml(
    `${input.studentFirstName} ${input.studentLastName}`.trim()
  );
  const courseName = escapeHtml(input.sectionName || 'N/A');
  const rawPosition = input.sectionPosition?.trim() || 'Intern';
  const position = escapeHtml(rawPosition);
  const article = getArticle(rawPosition);
  const issuedDateStr = escapeHtml(formatShortMonthDate(input.issuedDate));
  const certNumber = escapeHtml(input.certificateNumber || 'N/A');
  const startDateStr = escapeHtml(formatDayMonthYear(input.startDate));
  const endDateStr = escapeHtml(formatDayMonthYear(input.endDate));
  const fontsCss = buildFontFaceCss(assets);

  if (templateKind === 'pursuing') {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Pursuing Certificate</title>
<style>
  ${fontsCss}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4; margin: 0; }
  body { margin: 0; padding: 0; font-family: 'Montserrat', Arial, sans-serif; width: 210mm; height: 297mm; position: relative; }
  .certificate-container { width: 210mm; height: 297mm; position: relative; overflow: hidden; }
  .background-image { position: absolute; top: 0; left: 0; width: 210mm; height: 297mm; z-index: 1; }
  .content-overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 2; padding: 48px 56px; }
  .date-cert-section { padding-top: 390px; font-size: 14px; color: #000; margin-bottom: 16px; padding-left: 48px; padding-right: 48px; display: flex; justify-content: space-between; }
  .certificate-content { font-size: 14px; line-height: 1.65; margin-top: 28px; margin-bottom: 10px; text-align: center; color: #000; padding-left: 48px; padding-right: 48px; }
  .certificate-content b { font-weight: bold; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="certificate-container">
    <img src="data:image/jpeg;base64,${backgroundBase64}" alt="Certificate Background" class="background-image">
    <div class="content-overlay">
      <div class="date-cert-section">
        <div>Date: ${issuedDateStr}</div>
        <div>Certificate No: ${certNumber}</div>
      </div>
      <div class="certificate-content">
        This is to certify that <b>${fullName}</b> is currently pursuing
        an internship in <b>${courseName}</b> with Knovista, which commenced on <b>${startDateStr}</b>.
      </div>
      <div class="certificate-content">
        The internship focuses on practical, industry-oriented learning designed to enhance knowledge and skills in <b>${courseName}</b>
      </div>
      <div class="certificate-content">
        We recognize ${pronouns.heShe} dedication and wish them success in completing the internship.
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  if (templateKind === 'completion') {
    const capitalizedHeShe =
      pronouns.heShe.charAt(0).toUpperCase() + pronouns.heShe.slice(1);
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Course Completion Certificate</title>
<style>
  ${fontsCss}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4; margin: 0; }
  body { margin: 0; padding: 0; font-family: 'Montserrat', Arial, sans-serif; width: 210mm; height: 297mm; position: relative; }
  .certificate-container { width: 210mm; height: 297mm; position: relative; overflow: hidden; }
  .background-image { position: absolute; top: 0; left: 0; width: 210mm; height: 297mm; z-index: 1; }
  .content-overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 2; padding: 48px 56px; padding-top: 430px; }
  .certificate-content { font-size: 14px; line-height: 1.65; margin-top: 28px; margin-bottom: 10px; text-align: center; color: #000; padding-left: 48px; padding-right: 48px; }
  .certificate-content b { font-weight: bold; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="certificate-container">
    <img src="data:image/jpeg;base64,${backgroundBase64}" alt="Certificate Background" class="background-image">
    <div class="content-overlay">
      <div class="certificate-content">
        This is to certify that <b>${fullName}</b> has successfully completed
        the <b>${courseName}</b> conducted by Knovista from
        <b>${startDateStr}</b> to <b>${endDateStr}</b>.
      </div>
      <div class="certificate-content">
        The program provided practical, industry-focused learning in <b>${courseName}</b>, and ${capitalizedHeShe} has successfully achieved the course outcomes.
      </div>
      <div class="certificate-content">
        We commend them for this accomplishment and wish continued success in their career journey.
      </div>
    </div>
  </div>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Internship Certificate</title>
<style>
  ${fontsCss}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4; margin: 0; }
  body { margin: 0; padding: 0; font-family: 'Montserrat', Arial, sans-serif; width: 210mm; height: 297mm; position: relative; }
  .certificate-container { width: 210mm; height: 297mm; position: relative; overflow: hidden; }
  .background-image { position: absolute; top: 0; left: 0; width: 210mm; height: 297mm; z-index: 1; }
  .content-overlay { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 2; padding: 48px 56px; }
  .date-cert-section { padding-top: 390px; font-size: 14px; color: #000; margin-bottom: 16px; padding-left: 48px; padding-right: 48px; display: flex; justify-content: space-between; }
  .certificate-content { font-size: 14px; line-height: 1.65; margin-top: 22px; margin-bottom: 10px; text-align: center; color: #000; padding-left: 48px; padding-right: 48px; }
  .certificate-content b { font-weight: bold; text-transform: uppercase; }
</style>
</head>
<body>
  <div class="certificate-container">
    <img src="data:image/jpeg;base64,${backgroundBase64}" alt="Certificate Background" class="background-image">
    <div class="content-overlay">
      <div class="date-cert-section">
        <div>Date: ${issuedDateStr}</div>
        <div>Certificate No: ${certNumber}</div>
      </div>
      <div class="certificate-content">
        This is to certify that <b>${fullName}</b> has successfully completed
        an internship with Knovista as ${article} <b>${position}</b> from
        <b>${startDateStr}</b> to <b>${endDateStr}</b>.
      </div>
      <div class="certificate-content">
        During this period, ${pronouns.heShe} gained hands-on experience in industry-relevant skills, exposure
        to modern workplace practices, and contributed effectively to assigned projects.
      </div>
      <div class="certificate-content">
        We appreciate ${pronouns.pronoun} dedication and professionalism and wish ${pronouns.pronoun2} success
        in ${pronouns.pronoun} future endeavours.
      </div>
    </div>
  </div>
</body>
</html>`;
}

