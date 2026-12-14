import React from "react";

interface BrandLogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  className?: string;
  variant?: "dark" | "light" | "adaptive" | "inherit";
}

export function BrandLogo({
  size = 28,
  className = "",
  variant = "adaptive",
  ...props
}: BrandLogoProps) {
  // variant="light": crisp white emblem for dark backgrounds
  // variant="dark": crisp dark emblem for light backgrounds
  // variant="adaptive": automatically dark in light theme, white in dark theme
  // variant="inherit": uses parent CSS text color via currentColor
  const colorClass =
    variant === "inherit"
      ? "text-current"
      : variant === "adaptive"
      ? "text-neutral-900 dark:text-white"
      : variant === "light"
      ? "text-white"
      : "text-neutral-950";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 274 274"
      fill="currentColor"
      fillRule="evenodd"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${colorClass} ${className}`}
      aria-hidden="true"
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd" d="M 122 1 L 115 2 L 109 3 L 97 6 L 94 7 L 91 8 L 86 10 L 81 12 L 69 18 L 64 21 L 61 23 L 54 28 L 49 32 L 32 49 L 28 54 L 25 58 L 23 61 L 21 64 L 18 69 L 12 81 L 10 86 L 8 91 L 7 94 L 6 97 L 3 109 L 2 114 L 1 122 L 1 152 L 2 159 L 3 164 L 6 176 L 7 179 L 8 182 L 10 187 L 12 192 L 18 204 L 23 212 L 25 215 L 28 219 L 32 224 L 49 241 L 54 245 L 58 248 L 61 250 L 64 252 L 71 256 L 75 258 L 81 261 L 88 264 L 91 265 L 94 266 L 104 269 L 109 270 L 115 271 L 122 272 L 151 272 L 159 271 L 164 270 L 168 269 L 172 268 L 179 266 L 182 265 L 185 264 L 192 261 L 196 259 L 202 256 L 209 252 L 212 250 L 215 248 L 219 245 L 224 241 L 242 223 L 245 219 L 248 215 L 250 212 L 255 204 L 261 192 L 263 187 L 265 182 L 266 179 L 267 176 L 270 164 L 271 159 L 272 152 L 272 122 L 271 114 L 270 109 L 267 97 L 266 94 L 265 91 L 263 86 L 261 81 L 255 69 L 252 64 L 250 61 L 248 58 L 245 54 L 241 49 L 224 32 L 219 28 L 215 25 L 212 23 L 209 21 L 204 18 L 190 11 L 179 7 L 176 6 L 164 3 L 158 2 L 151 1 Z M 212 134 L 226 134 L 230 135 L 233 136 L 235 137 L 238 139 L 243 144 L 245 147 L 246 149 L 247 151 L 248 154 L 249 160 L 249 166 L 248 173 L 247 177 L 244 186 L 242 190 L 239 196 L 236 201 L 234 204 L 231 208 L 227 213 L 214 226 L 208 231 L 199 237 L 194 240 L 192 241 L 190 242 L 185 244 L 176 247 L 172 248 L 156 248 L 153 247 L 150 246 L 148 245 L 145 243 L 139 237 L 136 231 L 135 228 L 134 224 L 134 213 L 135 208 L 137 201 L 138 198 L 145 184 L 151 175 L 155 170 L 171 154 L 175 151 L 187 143 L 195 139 L 200 137 L 207 135 Z M 215 62 L 219 62 L 223 63 L 229 66 L 232 68 L 239 75 L 241 78 L 244 84 L 245 87 L 246 90 L 246 103 L 245 106 L 244 109 L 237 116 L 232 118 L 226 118 L 222 117 L 216 114 L 213 112 L 207 106 L 205 103 L 203 100 L 202 98 L 200 93 L 199 89 L 199 78 L 200 75 L 203 69 L 206 66 L 209 64 L 211 63 Z M 116 20 L 133 20 L 139 21 L 143 22 L 146 23 L 149 24 L 157 28 L 161 31 L 165 35 L 166 35 L 169 38 L 169 39 L 173 43 L 175 46 L 179 54 L 180 57 L 181 60 L 182 64 L 183 70 L 183 87 L 182 93 L 181 98 L 179 105 L 177 110 L 175 115 L 171 123 L 168 128 L 166 131 L 164 134 L 161 138 L 157 143 L 143 157 L 138 161 L 131 166 L 126 169 L 119 173 L 110 177 L 107 178 L 104 179 L 100 180 L 96 181 L 91 182 L 83 183 L 74 183 L 67 182 L 62 181 L 53 178 L 51 177 L 49 176 L 44 173 L 39 169 L 33 163 L 30 159 L 28 156 L 25 150 L 23 145 L 22 141 L 21 137 L 21 129 L 20 128 L 20 121 L 21 111 L 23 102 L 24 99 L 25 96 L 27 91 L 29 86 L 30 84 L 35 75 L 37 72 L 39 69 L 42 65 L 46 60 L 61 45 L 65 42 L 69 39 L 72 37 L 75 35 L 80 32 L 84 30 L 90 27 L 96 25 L 105 22 L 110 21 Z" />
    </svg>
  );
}
