import { EditableSvgStudio } from '../../components/studio/EditableSvgStudio';

export function AdminMediaPage() {
  return (
    <div className="space-y-8">
      <div className="border border-[#E2DDD3] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B6066]">
          <span>Admin Studio</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular text-[#172B3A]">/admin/media</span>
          <span aria-hidden="true">·</span>
          <span>Cloudinary Media Pipeline Scheduled for Future Phase</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-medium tracking-tight text-[#172B3A] sm:text-4xl">
          Brand Media &amp; Editable Layer Studio
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5B6066]">
          Compose and inspect editable layered SVG campaign graphics (toggle layers, reorder
          stacking, edit live text copy, restyle colors, and export .svg) or render high-resolution
          1K, 2K, and 4K brand photography via server-side Gemini endpoints.
        </p>
      </div>

      <EditableSvgStudio />
    </div>
  );
}
