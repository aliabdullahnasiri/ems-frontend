import type { FormEventHandler, ReactNode } from 'react';
import { Box, type SxProps, type Theme } from '@mui/material';
import { FormContext, useFormValidation, type FieldRule } from './formValidation';

export function ValidatedForm({ children, onSubmit, validateField, id, sx }: {
  children: ReactNode; onSubmit: FormEventHandler<HTMLFormElement>; validateField?: FieldRule; id?: string; sx?: SxProps<Theme>;
}) {
  const validation = useFormValidation(validateField);
  return <Box component="form" id={id} sx={sx} noValidate onBlur={validation.onBlur} onSubmit={event => {
    event.preventDefault();
    if (validation.check(event.currentTarget)) onSubmit(event);
  }}>
    <FormContext.Provider value={validation}>{children}</FormContext.Provider>
  </Box>;
}
