/**
 * Create an Error carrying an HTTP status code.
 * Routes that use transactions can throw these and handle them in one place.
 */
export const httpError = (status, message) => {
  const error = new Error(message)
  error.status = status
  return error
}
