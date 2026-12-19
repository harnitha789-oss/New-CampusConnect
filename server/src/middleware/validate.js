import { validationResult } from 'express-validator'

/**
 * Run after a list of express-validator rules. If anything failed,
 * respond with 422 and a clear list of field errors.
 */
export const validate = (req, res, next) => {
  const result = validationResult(req)
  if (result.isEmpty()) return next()

  const errors = result.array().map((e) => ({
    field: e.path,
    message: e.msg,
  }))

  return res.status(422).json({
    message: errors[0].message,
    errors,
  })
}
