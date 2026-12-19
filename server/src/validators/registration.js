import { body } from 'express-validator'

export const registrationRules = [
  body('program_id')
    .isString()
    .withMessage('Program is required.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Program is required.')
    .bail()
    .isLength({ max: 64 })
    .withMessage('Invalid program.'),
]
