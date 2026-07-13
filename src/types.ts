export interface Folder {
  id: string;
  name: string;
}

export interface ProductIdentificatie {
  merk: string;
  model: string;
  geschatte_staat: string;
}

export interface PrijsAnalyse {
  marktprijs_min: number;
  marktprijs_max: number;
  aanbevolen_vraagprijs: number;
  minimaal_acceptabele_prijs: number;
  toelichting_prijs: string;
}

export interface Advertentie {
  titel: string;
  beschrijving: string;
  tags: string[];
}

export interface AnalysisReport {
  product_identificatie: ProductIdentificatie;
  prijs_analyse: PrijsAnalyse;
  advertentie: Advertentie;
}
