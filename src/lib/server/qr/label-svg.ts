import QRCode from 'qrcode';

export type LabelSize = '3x3' | '5x5';

export interface QrMatrix {
	size: number;
	data: Uint8Array;
}

export function createQrMatrix(url: string): QrMatrix {
	const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
	return {
		size: qr.modules.size,
		data: qr.modules.data
	};
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

function buildQrPaths(matrix: QrMatrix, offsetX: number, offsetY: number, drawSize: number): string {
	const cell = drawSize / matrix.size;
	const parts: string[] = [];

	for (let r = 0; r < matrix.size; r++) {
		for (let c = 0; c < matrix.size; c++) {
			if (matrix.data[r * matrix.size + c]) {
				const x = (offsetX + c * cell).toFixed(3);
				const y = (offsetY + r * cell).toFixed(3);
				const w = (cell + 0.02).toFixed(3);
				parts.push(`M${x} ${y}h${w}v${w}h-${w}z`);
			}
		}
	}

	return parts.join('');
}

/**
 * Builds standalone crisp QR SVG (with 4-module white quiet zone) for preview and scanning.
 */
export function buildQrOnlySvg(url: string): string {
	const matrix = createQrMatrix(url);
	const quiet = 4;
	const total = matrix.size + quiet * 2;
	const pathData = buildQrPaths(matrix, quiet, quiet, matrix.size);

	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="Kode QR"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${pathData}" fill="#17201C"/></svg>`;
}

/**
 * Renders one physical sticker label group inside a coordinate box (mm units).
 * Ensures generous white quiet zone around the QR code so 3x3 cm stickers scan cleanly.
 */
function renderStickerContent(params: {
	matrix: QrMatrix;
	code: string;
	domain: string;
	x: number;
	y: number;
	sizeMm: number;
	showCutGuide: boolean;
}): string {
	const { matrix, code, domain, x, y, sizeMm, showCutGuide } = params;
	const isSmall = sizeMm <= 32;

	// Generous white quiet zone & margins proportional to physical mm
	const topPad = isSmall ? 2.0 : 3.4;
	const qrSize = isSmall ? 18.2 : 30.8;
	const qrX = x + (sizeMm - qrSize) / 2;
	const qrY = y + topPad;

	const codeY = qrY + qrSize + (isSmall ? 3.2 : 5.2);
	const hintY = codeY + (isSmall ? 2.5 : 4.2);
	const domainY = hintY + (isSmall ? 2.2 : 3.6);

	const codeFont = isSmall ? 2.5 : 4.2;
	const hintFont = isSmall ? 1.55 : 2.55;
	const domainFont = isSmall ? 1.4 : 2.3;
	const cx = x + sizeMm / 2;

	const qrPath = buildQrPaths(matrix, qrX, qrY, qrSize);

	const borderAttr = showCutGuide
		? `stroke="#94A39B" stroke-width="0.25" stroke-dasharray="1.4 1.2"`
		: `stroke="#E2E8E4" stroke-width="0.3"`;

	return [
		`<g>`,
		`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${sizeMm}" height="${sizeMm}" rx="${isSmall ? 1.5 : 2.5}" fill="#FFFFFF" ${borderAttr}/>`,
		`<rect x="${(qrX - 1.2).toFixed(2)}" y="${(qrY - 1.2).toFixed(2)}" width="${(qrSize + 2.4).toFixed(2)}" height="${(qrSize + 2.4).toFixed(2)}" fill="#FFFFFF"/>`,
		`<path d="${qrPath}" fill="#17201C" shape-rendering="crispEdges"/>`,
		`<text x="${cx.toFixed(2)}" y="${codeY.toFixed(2)}" text-anchor="middle" font-family="JetBrains Mono, ui-monospace, monospace" font-weight="700" font-size="${codeFont}" letter-spacing="0.18" fill="#17201C">${escapeXml(code)}</text>`,
		`<text x="${cx.toFixed(2)}" y="${hintY.toFixed(2)}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="600" font-size="${hintFont}" fill="#17201C">Scan jika menemukan barang ini</text>`,
		`<text x="${cx.toFixed(2)}" y="${domainY.toFixed(2)}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="600" font-size="${domainFont}" fill="#0097B2">${escapeXml(domain)}</text>`,
		`</g>`
	].join('');
}

export function buildSingleLabelSvg(params: {
	url: string;
	code: string;
	domain: string;
	size: LabelSize;
}): string {
	const sizeMm = params.size === '3x3' ? 30 : 50;
	const matrix = createQrMatrix(params.url);
	const body = renderStickerContent({
		matrix,
		code: params.code,
		domain: params.domain,
		x: 0,
		y: 0,
		sizeMm,
		showCutGuide: false
	});

	return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${sizeMm}mm" height="${sizeMm}mm" viewBox="0 0 ${sizeMm} ${sizeMm}">${body}</svg>`;
}

/**
 * Generates an A4 (210mm x 297mm) printable sheet with 6 labels (2 columns x 3 rows) and dashed cut guides.
 */
export function buildA4SheetSvg(params: {
	url: string;
	code: string;
	itemName: string;
	domain: string;
	size: LabelSize;
}): string {
	const pageW = 210;
	const pageH = 297;
	const sizeMm = params.size === '3x3' ? 30 : 50;
	const cols = 2;
	const rows = 3;
	const gapMm = 10;

	const gridW = cols * sizeMm + (cols - 1) * gapMm;
	const startX = (pageW - gridW) / 2;
	const startY = 36;

	const matrix = createQrMatrix(params.url);
	const stickers: string[] = [];

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const sx = startX + c * (sizeMm + gapMm);
			const sy = startY + r * (sizeMm + gapMm);
			stickers.push(
				renderStickerContent({
					matrix,
					code: params.code,
					domain: params.domain,
					x: sx,
					y: sy,
					sizeMm,
					showCutGuide: true
				})
			);
		}
	}

	const sizeLabel = params.size === '3x3' ? '3x3 cm' : '5x5 cm';
	const header = [
		`<text x="105" y="18" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="700" font-size="5" fill="#17201C">Lembar Stiker arvo (${escapeXml(params.code)})</text>`,
		`<text x="105" y="25" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-weight="400" font-size="3.2" fill="#5B6B62">${escapeXml(params.itemName)} | Ukuran ${sizeLabel} | 6 label siap potong di kertas A4 skala 100%</text>`
	].join('');

	return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}mm" height="${pageH}mm" viewBox="0 0 ${pageW} ${pageH}"><rect width="${pageW}" height="${pageH}" fill="#FFFFFF"/>${header}${stickers.join('')}</svg>`;
}
