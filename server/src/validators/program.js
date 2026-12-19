import { body } from 'express-validator'

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const optionalText = (field, label, max) =>
  body(field)
    .optional({ values: 'falsy' })
    .isString()
    .withMessage(`${label} must be text.`)
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${label} must be at most ${max} characters.`)

export const programRules = [
  body('title')
    .isString()
    .withMessage('Title is required.')
    .bail()
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage('Title must be between 5 and 150 characters.'),
  body('description')
    .isString()
    .withMessage('Description is required.')
    .bail()
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must be between 10 and 5000 characters.'),
  body('category_id')
    .isString()
    .withMessage('Category is required.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Category is required.'),
  body('department_id')
    .isString()
    .withMessage('Department is required.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Department is required.'),
  body('format')
    .optional({ values: 'falsy' })
    .isIn(['On campus', 'Online', 'Hybrid'])
    .withMessage('Format must be On campus, Online, or Hybrid.'),
  optionalText('venue', 'Venue', 200),
  body('start_date')
    .isISO8601()
    .withMessage('A valid start date is required.')
    .bail()
    .toDate(),
  body('end_date')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('End date is not a valid date.')
    .bail()
    .toDate(),
  body('registration_deadline')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Registration deadline is not a valid date.')
    .bail()
    .toDate(),
  body('capacity')
    .isInt({ min: 1, max: 100000 })
    .withMessage('Capacity must be a whole number between 1 and 100,000.')
    .toInt(),
  optionalText('learning_objectives', 'Learning objectives', 5000),
  optionalText('prerequisites', 'Prerequisites', 3000),
  optionalText('eligibility', 'Eligibility', 2000),
  optionalText('trainer_name', 'Trainer name', 150),
  optionalText('contact_details', 'Contact details', 200),

  // Sessions (optional array of up to 100 items)
  body('sessions')
    .optional()
    .isArray({ max: 100 })
    .withMessage('Sessions must be a list of at most 100 items.'),
  body('sessions.*.title')
    .isString()
    .withMessage('Each session needs a title.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Each session needs a title.')
    .bail()
    .isLength({ max: 150 })
    .withMessage('Session title must be at most 150 characters.'),
  body('sessions.*.session_date')
    .isISO8601()
    .withMessage('Each session needs a valid date.')
    .bail()
    .toDate(),
  body('sessions.*.start_time')
    .isString()
    .matches(TIME_RE)
    .withMessage('Session start time must be in HH:mm format.'),
  body('sessions.*.end_time')
    .isString()
    .matches(TIME_RE)
    .withMessage('Session end time must be in HH:mm format.'),
  body('sessions.*.venue')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Session venue must be at most 200 characters.'),
  body('sessions.*.trainer_name')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .isLength({ max: 150 })
    .withMessage('Session trainer name must be at most 150 characters.'),
]

export const reviewRules = [
  body('decision')
    .isIn(['approve', 'reject'])
    .withMessage('Decision must be approve or reject.'),
  body('note')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Note must be text.')
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Note must be at most 500 characters.'),
]
