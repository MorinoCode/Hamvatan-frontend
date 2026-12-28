import { useState, type ChangeEventHandler, type FocusEventHandler } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import FormField from '@/components/FormField/FormField'

interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
  error?: string
  required?: boolean
  disabled?: boolean
  autoComplete?: string
  dir?: 'ltr' | 'rtl' | 'auto'
}

export default function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  required = false,
  disabled = false,
  autoComplete,
  dir = 'ltr',
}: PasswordFieldProps) {
  const [show, setShow] = useState(false)

  return (
    <FormField
      id={id}
      label={label}
      type={show ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      required={required}
      disabled={disabled}
      autoComplete={autoComplete}
      dir={dir}
      adornment={
        <button
          type="button"
          className="password-adornment"
          onClick={() => setShow((prev) => !prev)}
          aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
          aria-pressed={show}
        >
          {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      }
    />
  )
}