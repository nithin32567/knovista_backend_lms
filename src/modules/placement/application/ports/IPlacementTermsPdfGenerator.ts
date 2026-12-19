export interface RenderPlacementTermsPdfInput {
  studentFullName: string;
  placementTypeName: string;
  dateFormatted: string;
}

export interface IPlacementTermsPdfGenerator {
  generate(input: RenderPlacementTermsPdfInput): Promise<Buffer>;
}

