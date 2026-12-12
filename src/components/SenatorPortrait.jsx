export default function SenatorPortrait({ member, size = 64, lazy = false }) {
  if (!member.portrait) return null
  return <img className="senator-portrait" src={member.portrait} alt=""
    width={size} height={size} loading={lazy ? 'lazy' : 'eager'} draggable={false} />
}
