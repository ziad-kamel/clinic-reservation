// Name for a block of the home page (offers, lab tests, doctors). A short teal bar and a gradient title, so each section is easy to find.
export function SectionHeading({ id, title }: { id: string; title: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="h-1 w-12 rounded-full bg-bright-teal" />
      <h2
        id={id}
        className="bg-gradient-to-r from-navy to-primary bg-clip-text pb-1 text-2xl font-bold leading-normal text-transparent sm:text-3xl"
      >
        {title}
      </h2>
    </div>
  );
}
