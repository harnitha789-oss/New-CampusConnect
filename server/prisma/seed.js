/**
 * CampusConnect seed script — safe to run more than once.
 *
 * Creates:
 *   - 12 departments
 *   - 9 activity categories
 *   - demo users (one per role + a few extra students/faculty)
 *   - demo programs in different workflow states
 *   - one demo registration
 *
 * Run with:  npm run db:seed   (from the server folder)
 *
 * NOTE: The demo passwords below are for LOCAL DEVELOPMENT ONLY.
 * Change or remove these accounts before deploying anywhere real.
 */
import { PrismaClient } from '@prisma/client'
import { PrismaLibSQL } from '@prisma/adapter-libsql'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })

const createSeedClient = () => {
  if (process.env.TURSO_DATABASE_URL) {
    const adapter = new PrismaLibSQL({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN || undefined,
    })
    return new PrismaClient({ adapter })
  }
  return new PrismaClient()
}

const prisma = createSeedClient()
const SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12', 10)

const at = (dayOffset, hour = 9, minute = 0) => {
  const d = new Date()
  d.setHours(hour, minute, 0, 0)
  d.setDate(d.getDate() + dayOffset)
  return d
}

const departments = [
  { code: 'CSE', name: 'Computer Science and Engineering', description: 'Software, systems, and computing fundamentals.', head_name: 'Dr. S. Ranganathan' },
  { code: 'IT', name: 'Information Technology', description: 'Applied computing, networks, and information systems.', head_name: 'Dr. N. Fatima' },
  { code: 'AI&DS', name: 'Artificial Intelligence & Data Science', description: 'Machine learning, data engineering, and analytics.', head_name: 'Dr. K. Menon' },
  { code: 'ECE', name: 'Electronics and Communication Engineering', description: 'Embedded systems, VLSI, and communication technology.', head_name: 'Dr. V. Iyer' },
  { code: 'EEE', name: 'Electrical and Electronics Engineering', description: 'Power systems, control, and electrical machines.', head_name: 'Dr. P. Deshmukh' },
  { code: 'MECH', name: 'Mechanical Engineering', description: 'Design, manufacturing, thermal, and robotics.', head_name: 'Dr. A. Siddiqui' },
  { code: 'CIVIL', name: 'Civil Engineering', description: 'Structures, transportation, and environmental engineering.', head_name: 'Dr. L. Thomas' },
  { code: 'MBA', name: 'Business Administration', description: 'Management, entrepreneurship, and strategy.', head_name: 'Dr. R. Malhotra' },
  { code: 'COMM', name: 'Commerce', description: 'Accounting, finance, and business studies.', head_name: 'Dr. S. Pillai' },
  { code: 'S&H', name: 'Sciences and Humanities', description: 'Mathematics, physics, chemistry, languages, and humanities.', head_name: 'Dr. M. Bose' },
  { code: 'PLACE', name: 'Placement Cell', description: 'Internships, career readiness, and recruitment drives.', head_name: 'Prof. D. Kulkarni' },
  { code: 'PES', name: 'Physical Education & Sports', description: 'Athletics, fitness, and sports competitions.', head_name: 'Coach R. D\'Souza' },
]

const categories = [
  { name: 'Technical Events', description: 'Symposiums, conferences, paper presentations, and technical contests.' },
  { name: 'Workshops & Training', description: 'Hands-on workshops, bootcamps, and skill training programs.' },
  { name: 'Hackathons & Coding', description: 'Coding contests, hackathons, and competitive programming.' },
  { name: 'Placement & Career', description: 'Placement drives, mock interviews, internships, and career guidance.' },
  { name: 'Cultural & Arts', description: 'Music, dance, drama, literature, and cultural festivals.' },
  { name: 'Sports & Fitness', description: 'Tournaments, fitness challenges, and sports meets.' },
  { name: 'Research & Innovation', description: 'Research colloquia, innovation challenges, and project expos.' },
  { name: 'Community Service', description: 'Outreach, volunteering, and social impact activities.' },
  { name: 'Faculty Development', description: 'FDPs, teaching workshops, and professional development.' },
]

const demoUsers = [
  { uid: 'ADMIN001', full_name: 'Ananya Rao', role: 'admin', password: 'Admin@12345', departmentCode: 'CSE' },
  { uid: 'FAC001', full_name: 'Dr. Meera Krishnan', role: 'faculty', password: 'Faculty@12345', departmentCode: 'CSE' },
  { uid: 'FAC002', full_name: 'Dr. Vikram Iyer', role: 'faculty', password: 'Faculty@12345', departmentCode: 'ECE' },
  { uid: 'FAC003', full_name: 'Dr. Kavya Menon', role: 'faculty', password: 'Faculty@12345', departmentCode: 'AI&DS' },
  { uid: 'ORG001', full_name: 'Rahul Verma', role: 'organiser', password: 'Organiser@12345', departmentCode: 'CSE' },
  { uid: 'ORG002', full_name: 'Sneha Kulkarni', role: 'organiser', password: 'Organiser@12345', departmentCode: 'PLACE' },
  { uid: 'STU001', full_name: 'Priya Sharma', role: 'student', password: 'Student@12345', departmentCode: 'CSE', academic_year: 3 },
  { uid: 'STU002', full_name: 'Arjun Nair', role: 'student', password: 'Student@12345', departmentCode: 'ECE', academic_year: 2 },
]

const demoPrograms = [
  {
    title: 'Full-Stack Web Development Bootcamp',
    description: 'A hands-on six-week bootcamp covering modern web development: HTML/CSS foundations, JavaScript, React on the front end, and Node.js with Express and SQL on the back end. Build and deploy a real project in teams.',
    category: 'Workshops & Training',
    departmentCode: 'CSE',
    creatorUid: 'ORG001',
    format: 'Hybrid',
    venue: 'Lab 302, CSE Block',
    startOffset: 20,
    endOffset: 40,
    deadlineOffset: 15,
    capacity: 40,
    trainer_name: 'Rahul Verma',
    learning_objectives: 'Build responsive interfaces with React\nDesign REST APIs with Express\nModel data in a relational database\nDeploy a full-stack app with confidence',
    prerequisites: 'Basic programming knowledge in any language.',
    eligibility: 'Open to all students across departments.',
    contact_details: 'organiser@campus.edu',
    status: 'Registration open',
    sessions: [
      { title: 'Web foundations & tooling', dayOffset: 20, start_time: '10:00', end_time: '12:30', venue: 'Lab 302' },
      { title: 'React fundamentals', dayOffset: 27, start_time: '10:00', end_time: '12:30', venue: 'Lab 302' },
      { title: 'APIs, databases & deployment', dayOffset: 34, start_time: '10:00', end_time: '12:30', venue: 'Online' },
    ],
  },
  {
    title: 'National Technical Symposium',
    description: 'A two-day technical symposium with paper presentations, project expo, robotics demo, and guest lectures from industry and academia. A flagship event for students across all engineering departments.',
    category: 'Technical Events',
    departmentCode: 'ECE',
    creatorUid: 'FAC002',
    format: 'On campus',
    venue: 'Main Auditorium',
    startOffset: 55,
    endOffset: 56,
    deadlineOffset: 45,
    capacity: 300,
    trainer_name: 'Dr. Vikram Iyer',
    learning_objectives: 'Present original technical work\nNetwork with industry experts\nLearn emerging technologies',
    eligibility: 'Open to all students and faculty.',
    contact_details: 'faculty.ece@campus.edu',
    status: 'Registration open',
    sessions: [
      { title: 'Inauguration & keynote', dayOffset: 55, start_time: '09:30', end_time: '11:00', venue: 'Main Auditorium' },
      { title: 'Paper presentations & project expo', dayOffset: 55, start_time: '11:30', end_time: '16:00', venue: 'Main Auditorium' },
      { title: 'Robotics demo & valedictory', dayOffset: 56, start_time: '10:00', end_time: '15:00', venue: 'Main Auditorium' },
    ],
  },
  {
    title: 'Placement Preparation Series',
    description: 'A structured placement readiness series covering aptitude, data structures, problem solving, resume building, group discussions, and mock interviews with feedback from recruiters.',
    category: 'Placement & Career',
    departmentCode: 'PLACE',
    creatorUid: 'ORG002',
    format: 'On campus',
    venue: 'Seminar Hall, Block B',
    startOffset: 12,
    endOffset: 45,
    deadlineOffset: 10,
    capacity: 120,
    trainer_name: 'Sneha Kulkarni',
    learning_objectives: 'Crack aptitude and coding rounds\nBuild a strong resume and profile\nPerform confidently in interviews',
    eligibility: 'Pre-final and final year students of all departments.',
    contact_details: 'placement@campus.edu',
    status: 'Registration open',
    sessions: [
      { title: 'Aptitude & logical reasoning', dayOffset: 12, start_time: '14:00', end_time: '16:00', venue: 'Seminar Hall, Block B' },
      { title: 'Resume building & mock interviews', dayOffset: 26, start_time: '14:00', end_time: '16:30', venue: 'Seminar Hall, Block B' },
    ],
  },
  {
    title: 'Python for Data Science Workshop',
    description: 'A weekend workshop introducing Python for data analysis: pandas, visualisation, and an introduction to machine learning with small hands-on datasets.',
    category: 'Workshops & Training',
    departmentCode: 'AI&DS',
    creatorUid: 'FAC003',
    format: 'Hybrid',
    venue: 'AI Lab, Block C',
    startOffset: 30,
    endOffset: 31,
    deadlineOffset: 25,
    capacity: 60,
    trainer_name: 'Dr. Kavya Menon',
    learning_objectives: 'Clean and analyse data with pandas\nCreate meaningful visualisations\nTrain a simple machine learning model',
    prerequisites: 'No prior Python experience required.',
    eligibility: 'Open to all students.',
    contact_details: 'faculty.aids@campus.edu',
    status: 'Registration open',
    sessions: [
      { title: 'Python & pandas basics', dayOffset: 30, start_time: '10:00', end_time: '13:00', venue: 'AI Lab, Block C' },
      { title: 'Visualisation & intro to ML', dayOffset: 31, start_time: '10:00', end_time: '13:00', venue: 'AI Lab, Block C' },
    ],
  },
  {
    title: 'Research Paper Writing Clinic',
    description: 'A practical clinic for final-year students and research scholars on framing a research problem, literature review, structure of a paper, citation tools, and avoiding plagiarism.',
    category: 'Research & Innovation',
    departmentCode: 'CSE',
    creatorUid: 'FAC001',
    format: 'On campus',
    venue: 'Seminar Hall, CSE Block',
    startOffset: 35,
    endOffset: 35,
    deadlineOffset: 30,
    capacity: 50,
    trainer_name: 'Dr. Meera Krishnan',
    learning_objectives: 'Structure a publishable research paper\nUse citation managers effectively\nUnderstand academic ethics',
    status: 'Submitted', // waits in the admin approval queue
    sessions: [],
  },
  {
    title: 'Robotics Club Open House',
    description: 'An informal open house where the Robotics Club showcases its current projects and invites new members to join upcoming builds. Draft — not yet submitted for approval.',
    category: 'Technical Events',
    departmentCode: 'CSE',
    creatorUid: 'ORG001',
    format: 'On campus',
    venue: 'Innovation Lab',
    startOffset: 42,
    endOffset: 42,
    deadlineOffset: 40,
    capacity: 80,
    trainer_name: 'Rahul Verma',
    status: 'Draft',
    sessions: [],
  },
]

async function main() {
  console.log('Seeding CampusConnect database...')

  // 1. Departments
  for (const dept of departments) {
    await prisma.department.upsert({
      where: { code: dept.code },
      update: { name: dept.name, description: dept.description, head_name: dept.head_name },
      create: dept,
    })
  }
  const allDepartments = await prisma.department.findMany()
  const deptByCode = Object.fromEntries(allDepartments.map((d) => [d.code, d]))

  // 2. Categories
  for (const category of categories) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: { description: category.description },
      create: category,
    })
  }
  const allCategories = await prisma.category.findMany()
  const categoryByName = Object.fromEntries(allCategories.map((c) => [c.name, c]))

  // 3. Users (only created if missing — existing passwords are never overwritten)
  const userByUid = {}
  for (const spec of demoUsers) {
    let user = await prisma.user.findUnique({ where: { uid: spec.uid } })
    if (!user) {
      user = await prisma.user.create({
        data: {
          uid: spec.uid,
          full_name: spec.full_name,
          role: spec.role,
          password_hash: await bcrypt.hash(spec.password, SALT_ROUNDS),
          department_id: spec.departmentCode ? deptByCode[spec.departmentCode]?.id || null : null,
          academic_year: spec.academic_year ?? null,
        },
      })
      console.log(`  created user ${spec.uid} (${spec.role})`)
    }
    userByUid[spec.uid] = user
  }

  // 4. Programs (skip by title if they already exist)
  for (const spec of demoPrograms) {
    const existing = await prisma.program.findFirst({ where: { title: spec.title } })
    if (existing) continue

    const creator = userByUid[spec.creatorUid]
    const department = deptByCode[spec.departmentCode]
    const category = categoryByName[spec.category]

    if (!creator || !department || !category) {
      console.warn(`  skipping "${spec.title}" — missing creator/department/category`)
      continue
    }

    const program = await prisma.program.create({
      data: {
        title: spec.title,
        description: spec.description,
        format: spec.format,
        venue: spec.venue || null,
        start_date: at(spec.startOffset),
        end_date: spec.endOffset ? at(spec.endOffset) : null,
        registration_deadline: spec.deadlineOffset ? at(spec.deadlineOffset, 23, 59) : null,
        capacity: spec.capacity,
        status: spec.status,
        learning_objectives: spec.learning_objectives || null,
        prerequisites: spec.prerequisites || null,
        eligibility: spec.eligibility || null,
        trainer_name: spec.trainer_name || null,
        contact_details: spec.contact_details || null,
        category_id: category.id,
        department_id: department.id,
        created_by: creator.id,
        reviewed_by: spec.status === 'Registration open' ? userByUid['ADMIN001']?.id || null : null,
        sessions: spec.sessions?.length
          ? {
              create: spec.sessions.map((s) => ({
                title: s.title,
                session_date: at(s.dayOffset, 9),
                start_time: s.start_time,
                end_time: s.end_time,
                venue: s.venue || null,
                trainer_name: spec.trainer_name || null,
              })),
            }
          : undefined,
      },
    })
    console.log(`  created program "${program.title}" (${program.status})`)
  }

  // 5. One demo registration so the student dashboard is not empty
  const bootcamp = await prisma.program.findFirst({ where: { title: 'Full-Stack Web Development Bootcamp' } })
  const demoStudent = userByUid['STU001']
  if (bootcamp && demoStudent) {
    await prisma.registration.upsert({
      where: { program_id_user_id: { program_id: bootcamp.id, user_id: demoStudent.id } },
      update: {},
      create: { program_id: bootcamp.id, user_id: demoStudent.id, status: 'registered' },
    })
  }

  console.log('\nSeed complete. Demo accounts (local development only):')
  for (const spec of demoUsers) {
    console.log(`  ${spec.role.padEnd(10)} ${spec.uid.padEnd(12)} ${spec.password}`)
  }
}

main()
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
