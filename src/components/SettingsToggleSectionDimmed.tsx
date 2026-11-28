import { ComponentProps } from "react";
import { SettingsToggleSection } from "./SettingsToggleSection";

// NOTE: same toggle with muted colors, for options that currently do nothing
export function SettingsToggleSectionDimmed(
  props: Omit<ComponentProps<typeof SettingsToggleSection>, "dimmed">,
) {
  return <SettingsToggleSection {...props} dimmed />;
}
