import { GemDossier } from "@/components/gem-dossier";
export default async function GemDossierPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  return <GemDossier id={id}/>;
}
