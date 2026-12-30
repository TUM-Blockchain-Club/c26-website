import { CheckIcon } from "@radix-ui/react-icons";
import { Text } from "@/components/text";

/** Numbered heading of one step in the card generators. */
export const StepHeader = ({
  activeStep,
  n,
  title,
  complete,
}: {
  activeStep: number;
  n: number;
  title: string;
  complete: boolean;
}) => (
  <div className="flex items-center gap-2">
    <span
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
        complete
          ? "bg-track-education/20 text-track-education"
          : activeStep === n
            ? "bg-gradient-tbc text-black"
            : "border border-line text-muted"
      }`}
    >
      {complete ? <CheckIcon className="h-3.5 w-3.5" /> : n}
    </span>
    <Text textType="lgsmall" className="font-bold">
      {title}
    </Text>
    {activeStep === n && (
      <span className="ml-1 rounded-full bg-gradient-tbc px-2 py-0.5 text-xs font-bold text-black">
        Start here
      </span>
    )}
  </div>
);
