import { body } from 'express-validator'

const lowerEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value)

const passwordRule = (field, label = 'Password') =>
  body(field)
    .isString()
    .withMessage(`${label} is required.`)
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage(`${label} must be between 8 and 72 characters.`)
    .bail()
    .matches(/[A-Za-z]/)
    .withMessage(`${label} must include at least one letter.`)
    .bail()
    .matches(/[0-9]/)
    .withMessage(`${label} must include at least one number.`)

export const registerRules = [
  body('full_name')
    .isString()
    .withMessage('Full name is required.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters.'),
  body('email')
    .isString()
    .withMessage('Email is required.')
    .bail()
    .customSanitizer(lowerEmail)
    .isEmail()
    .withMessage('Please enter a valid email address.')
    .bail()
    .isLength({ max: 254 })
    .withMessage('Email is too long.'),
  passwordRule('password'),
  // Self-registration can never create an admin. Admins are created by seeding / promotion.
  body('role')
    .optional({ values: 'falsy' })
    .isIn(['student', 'faculty', 'organiser'])
    .withMessage('Role must be student, faculty, or organiser.'),
  body('department_id')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid department.')
    .bail()
    .isLength({ max: 64 })
    .withMessage('Invalid department.'),
  body('academic_year')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 6 })
    .withMessage('Academic year must be between 1 and 6.')
    .toInt(),
]

export const loginRules = [
  body('email')
    .isString()
    .withMessage('Email is required.')
    .bail()
    .customSanitizer(lowerEmail)
    .isEmail()
    .withMessage('Please enter a valid email address.'),
  body('password')
    .isString()
    .withMessage('Password is required.')
    .bail()
    .notEmpty()
    .withMessage('Password is required.'),
]

export const profileRules = [
  body('full_name')
    .optional()
    .isString()
    .withMessage('Full name must be text.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Full name must be between 2 and 100 characters.'),
  body('department_id')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Invalid department.')
    .bail()
    .isLength({ max: 64 })
    .withMessage('Invalid department.'),
  body('academic_year')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 6 })
    .withMessage('Academic year must be between 1 and 6.')
    .toInt(),
]

export const passwordChangeRules = [
  body('current_password')
    .isString()
    .withMessage('Current password is required.')
    .bail()
    .notEmpty()
    .withMessage('Current password is required.'),
  passwordRule('new_password', 'New password'),
]
