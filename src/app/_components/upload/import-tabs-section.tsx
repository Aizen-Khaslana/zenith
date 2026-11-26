"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ManualSection } from "./manual-section";
import { UploadSection, type UploadSample } from "./upload-section";

type ImportTabsSectionProps = {
  hasData: boolean;
  today: string;
  sample: UploadSample;
  /** Panel "Siapkan berkas Anda", dirender server. */
  panel: React.ReactNode;
};

/** Dua tab impor: Unggah File dan Input Manual (PRD 5.2). */
export function ImportTabsSection({
  hasData,
  today,
  sample,
  panel,
}: ImportTabsSectionProps) {
  return (
    <Tabs defaultValue="upload" className="gap-5">
      <TabsList className="h-10! w-full sm:w-fit">
        <TabsTrigger value="upload" className="px-4">
          Unggah File
        </TabsTrigger>
        <TabsTrigger value="manual" className="px-4">
          Input Manual
        </TabsTrigger>
      </TabsList>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:items-start">
        <div className="min-w-0">
          <TabsContent value="upload">
            <UploadSection hasData={hasData} sample={sample} />
          </TabsContent>
          <TabsContent value="manual">
            <ManualSection hasData={hasData} today={today} />
          </TabsContent>
        </div>
        {panel}
      </div>
    </Tabs>
  );
}
