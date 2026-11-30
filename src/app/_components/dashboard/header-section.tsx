import { PageHeader } from "@/components/page-header";
import { firstName } from "@/lib/format/first-name";

const TAGLINE = "Kenali kondisi hari ini, rencanakan hari esok.";

type HeaderSectionProps = {
  userName: string;
};

export function HeaderSection({ userName }: HeaderSectionProps) {
  const name = firstName(userName);
  return (
    <PageHeader
      title="Dashboard"
      description={name ? `Halo, ${name}. ${TAGLINE}` : TAGLINE}
    />
  );
}
