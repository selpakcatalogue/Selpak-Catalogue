import { startTransition } from "react";

/**
 * Wraps a React 19 `useActionState` dispatch so validation or server errors do not
 * clear uncontrolled inputs (`defaultValue`) via React's automatic formAction reset.
 * Keep `action={action}` on `<form>` as well for progressive enhancement without JS.
 */
export function keepValuesSubmit(action: (formData: FormData) => void) {
  return (event: React.SyntheticEvent<HTMLFormElement>) => {
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter?.hasAttribute("formaction")) return;
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => {
      action(formData);
    });
  };
}
