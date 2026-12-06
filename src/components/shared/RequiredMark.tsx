import { memo } from 'react';

export const RequiredMark = memo(function RequiredMark() {
  return (
    <span className="text-danger mr-0.5 font-bold" aria-hidden="true">
      *
    </span>
  );
});
