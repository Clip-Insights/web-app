import ExtensionCta from './ExtensionCta';

export default function InstallExtensionStep() {
  return (
    <section aria-labelledby="install-heading" className="mt-6 rounded-lg border bg-background p-4">
      <h2 id="install-heading" className="text-base font-semibold">
        Next: add Clip Insights to Chrome
      </h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        Take notes and screenshots right beside any YouTube lesson.
      </p>
      <ExtensionCta campaign="signup-success" label="Add to Chrome" className="mt-3" />
    </section>
  );
}
