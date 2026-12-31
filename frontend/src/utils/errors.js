export function getErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.response) return 'Something went wrong. Please try again.';
  return 'Could not reach the server. Please try again.';
}
