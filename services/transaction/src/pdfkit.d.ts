declare module 'pdfkit' {
    class PDFDocument {
        constructor(options?: any);
        pipe(destination: any): this;
        fontSize(size: number): this;
        font(name: string): this;
        text(text: string, options?: any): this;
        text(text: string, x?: number, y?: number, options?: any): this;
        moveDown(lines?: number): this;
        addPage(options?: any): this;
        end(): void;
        y: number;
    }
    export default PDFDocument;
}
