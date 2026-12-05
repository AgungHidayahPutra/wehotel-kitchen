import { useId } from 'react';

interface Props {
    label: string;
    description: string;
    checked: boolean;
    disabled?: boolean;
    onChange: (checked: boolean) => void;
}

export default function ShiftStatusSwitch({
    label,
    description,
    checked,
    disabled = false,
    onChange,
}: Props) {
    const labelId = useId();

    const descriptionId = useId();

    return (
        <div className="shift-status-control">
            <div className="shift-status-copy">
                <strong id={labelId}>
                    {label}
                </strong>

                <small id={descriptionId}>
                    {description}
                </small>
            </div>

            <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-labelledby={labelId}
                aria-describedby={descriptionId}
                disabled={disabled}
                className={`shift-status-switch ${checked ? 'is-on' : 'is-off'
                    }`}
                onClick={() => onChange(!checked)}
            >
                <span className="shift-switch-thumb" />
            </button>
        </div>
    );
}