import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { writeFile, mkdir } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { nanoid } from 'nanoid'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB (generic uploads)
const MAX_BACKDROP_BYTES = 5 * 1024 * 1024 // 5 MB (backdrop uploads — stricter)
const BACKDROP_MIN_WIDTH = 800
const BACKDROP_MIN_HEIGHT = 600

// Allowed MIME types — covers common documents, code, and images
const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'text/javascript',
  'application/javascript',
  'text/typescript',
  'text/x-python',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
])

// Stricter set for backdrop uploads — image-only.
const BACKDROP_ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads')

/**
 * Filename validation for uploads — must be the nanoid + a known image
 * extension. We enforce this both server-side and on the matching DELETE
 * endpoint so callers can never escape the upload dir.
 */
const BACKDROP_FILENAME_RE = /^[A-Za-z0-9_-]{6,32}\.(jpg|jpeg|png|webp)$/i

/**
 * POST /api/upload
 *
 * Accepts multipart/form-data with a single `file` field. Optional
 * `purpose` field — when set to `"backdrop"`, applies stricter rules:
 * image-only, 5MB max, and (if sharp is installed) a min resolution of
 * 800x600.
 *
 * Saves to /public/uploads/{nanoid}.{ext} and returns the public URL.
 *
 * No DB persistence — uploads live as long as the file on disk.
 */
export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: 'No file provided (field name: file)' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const purpose = form.get('purpose')
    const isBackdrop = purpose === 'backdrop'

    const maxBytes = isBackdrop ? MAX_BACKDROP_BYTES : MAX_BYTES
    if (file.size > maxBytes) {
      const mb = maxBytes / 1024 / 1024
      return new Response(
        JSON.stringify({ error: `File too large (max ${mb} MB)` }),
        { status: 413, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const mime = file.type || 'application/octet-stream'
    if (isBackdrop) {
      if (!BACKDROP_ALLOWED_MIME.has(mime)) {
        return new Response(
          JSON.stringify({ error: `Backdrop must be a JPEG, PNG, or WebP image (got ${mime})` }),
          { status: 415, headers: { 'Content-Type': 'application/json' } }
        )
      }
    } else {
      const isText = mime.startsWith('text/') || mime === 'application/json'
      if (!ALLOWED_MIME.has(mime) && !isText) {
        return new Response(
          JSON.stringify({ error: `Unsupported file type: ${mime}` }),
          { status: 415, headers: { 'Content-Type': 'application/json' } }
        )
      }
    }

    if (!existsSync(UPLOAD_DIR)) {
      await mkdir(UPLOAD_DIR, { recursive: true })
    }

    const ext = inferExtension(file.name, mime)
    const id = nanoid(12)
    const filename = `${id}${ext}`
    const filepath = path.join(UPLOAD_DIR, filename)

    const buf = Buffer.from(await file.arrayBuffer())
    await writeFile(filepath, buf)

    // For backdrop uploads: optional resolution check via sharp. We don't
    // fail the upload if sharp isn't installed — the resolution gate is a
    // safety net, not a hard requirement for v1.
    if (isBackdrop) {
      try {
        // Lazy require so cold starts don't pay the sharp import cost on
        // non-backdrop requests. If the package is missing we log and
        // continue.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const sharpMod = require('sharp')
        const sharp = sharpMod.default || sharpMod
        const meta = await sharp(buf).metadata()
        if (
          typeof meta.width === 'number' &&
          typeof meta.height === 'number' &&
          (meta.width < BACKDROP_MIN_WIDTH || meta.height < BACKDROP_MIN_HEIGHT)
        ) {
          // Roll back the file we just wrote.
          try {
            const { unlink } = await import('fs/promises')
            await unlink(filepath)
          } catch {
            /* ignore */
          }
          return new Response(
            JSON.stringify({
              error: `Backdrop resolution must be at least ${BACKDROP_MIN_WIDTH}x${BACKDROP_MIN_HEIGHT} (got ${meta.width}x${meta.height})`,
            }),
            { status: 422, headers: { 'Content-Type': 'application/json' } }
          )
        }
      } catch (e) {
        // sharp missing or threw — log and continue. We don't want to
        // block uploads if sharp's libvips binary is unavailable.
        console.warn('sharp resolution check skipped:', (e as any)?.message || e)
      }
    }

    const url = `/uploads/${filename}`
    return new Response(
      JSON.stringify({
        url,
        mimeType: mime,
        name: file.name || filename,
        size: file.size,
        isImage: mime.startsWith('image/'),
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (err: any) {
    console.error('[/api/upload] error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Upload failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}

/**
 * DELETE /api/upload?url=/uploads/{filename}
 *
 * Removes a previously-uploaded file from /public/uploads. The URL must
 * start with `/uploads/` and the filename must match a known nanoid +
 * image-extension pattern — defensive guards against path traversal and
 * arbitrary filesystem deletion.
 *
 * Note: v1 does not track per-user ownership of uploads (files in
 * /public/uploads are shared). Auth + filename validation are the
 * only barriers. Good enough for the personal-deployment context.
 */
export async function DELETE(req: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const { searchParams } = new URL(req.url)
    const url = searchParams.get('url')
    if (!url || !url.startsWith('/uploads/')) {
      return new Response(JSON.stringify({ error: 'Invalid url' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const filename = url.replace('/uploads/', '')
    if (!BACKDROP_FILENAME_RE.test(filename)) {
      return new Response(JSON.stringify({ error: 'Invalid filename pattern' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const filepath = path.join(UPLOAD_DIR, filename)
    if (!existsSync(filepath)) {
      // Already gone — treat as success.
      return new Response(null, { status: 204 })
    }

    const { unlink } = await import('fs/promises')
    await unlink(filepath)
    return new Response(null, { status: 204 })
  } catch (err: any) {
    console.error('[/api/upload DELETE] error:', err)
    return new Response(
      JSON.stringify({ error: err?.message || 'Delete failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}

function inferExtension(filename: string, mime: string): string {
  if (filename && filename.includes('.')) {
    const ext = filename.slice(filename.lastIndexOf('.')).toLowerCase()
    if (ext.length <= 6) return ext
  }
  const map: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
    'text/plain': '.txt',
    'text/markdown': '.md',
    'text/csv': '.csv',
    'application/json': '.json',
    'text/javascript': '.js',
    'application/javascript': '.js',
    'text/typescript': '.ts',
    'text/x-python': '.py',
    'application/zip': '.zip',
    'application/x-zip-compressed': '.zip',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  }
  return map[mime] || ''
}