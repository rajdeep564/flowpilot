import { useState } from 'react';
import { getErrorMessage } from '@/utils/errors';

// Holds form values, field errors and the submitting state.
export function useForm(initialValues, onSubmit) {
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = ({ target }) => {
    setValues((current) => ({ ...current, [target.name]: target.value }));
    setFieldErrors((current) => ({ ...current, [target.name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const fields = err.response?.data?.fields;
      if (fields) setFieldErrors(fields);
      else setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (name) => ({
    name,
    value: values[name],
    error: fieldErrors[name],
    onChange: handleChange,
  });

  return { field, error, isSubmitting, handleSubmit };
}
