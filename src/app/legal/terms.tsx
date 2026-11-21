import { LegalDocumentView } from '@/components/ui/legal/LegalDocumentView';
import { TERMS_OF_USE } from '@/content/legal';

export default function TermsOfUseScreen() {
  return <LegalDocumentView document={TERMS_OF_USE} fallback="/login" />;
}
