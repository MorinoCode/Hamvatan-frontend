import type {
  ChangeEventHandler,
  FocusEventHandler,
  HTMLInputTypeAttribute,
  InputHTMLAttributes,
  ReactNode,
} from 'react'
import './FormField.css'

interface FormFieldProps {
  id: string
  label: ReactNode
  type?: HTMLInputTypeAttribute
  value: string
  onChange: ChangeEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
  name?: string
  error?: string
  hint?: ReactNode
  required?: boolean
  disabled?: boolean
  autoComplete?: string
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  maxLength?: number
  placeholder?: string
  dir?: 'ltr' | 'rtl' | 'auto'
  adornment?: ReactNode
}

/**
 * یک فیلد متنی مشترک: برچسب + ورودی + راهنما/خطا با اتصال درست aria.
 * `adornment` برای دکمه‌ی کنار ورودی است (مثل نمایش/پنهان‌کردن رمز).
 */
export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  name,
  error,
  hint,
  required = false,
  disabled = false,
  autoComplete,
  inputMode,
  maxLength,
  placeholder,
  dir,
  adornment,
}: FormFieldProps) {
  const hintId = hint && !error ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`form-field ${error ? 'form-field--invalid' : ''}`}>
      <label className="form-field__label" htmlFor={id}>
        {label}
        {required && (
          <span className="form-field__required" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div
        className={`form-field__control ${adornment ? 'form-field__control--with-adornment' : ''}`}
        dir={dir}
      >
        <input
          id={id}
          name={name ?? id}
          type={type}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          className="form-field__input"
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          inputMode={inputMode}
          maxLength={maxLength}
          placeholder={placeholder}
          dir={dir}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
        />
        {adornment && <div className="form-field__adornment">{adornment}</div>}
      </div>

      {hintId && (
        <p className="form-field__hint" id={hintId}>
          {hint}
        </p>
      )}
      {errorId && (
        <p className="form-field__error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  )
}
