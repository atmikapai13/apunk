import styles from './Contact.module.css'
import MobileHeader from '../components/MobileHeader'
import SocialIcons from '../components/SocialIcons'
import atmika from '../assets/atmika-scary.png'
import badge from '../assets/local-guides-badge.svg'

export default function Contact() {
  return (
    <div>
      <MobileHeader page="contact" />
      <div className={styles.contactPhotoWrap}>
        <img src={atmika} alt="Atmika Pai" className={styles.contactPhoto} />
      </div>
      <div className={styles.body}>
        <div className={styles.copy}>
      <p className={styles.contactText}>
        The beauty of living in New York City is that the density of people & ideas offers serendipitous encounters. 
        If you’re in NYC and want to chat, let's grab a coffee. 
        <br></br>Email me at <a href="mailto:atmikapai13@gmail.com">atmikapai13@gmail.com</a>.  
        </p>
        
        <p className={styles.contactText}>
          <br></br>
          
          I'm a google maps<a href="https://www.google.com/maps/contrib/118041312174586755892/reviews/@38.1141818,-114.9171383,4z/data=!3m1!4b1!4m3!8m2!3m1!1e1?entry=ttu&g_ep=EgoyMDI2MTAyOC4wIKXMDSoASAFQAw%3D%3D" target="_blank" rel="noopener"> local guide level 6</a>, and here's some of my stats:
        </p>
          <a className={styles.badge} href="https://www.localguides-ranking.com/profile/862243/" target="_blank" rel="noopener" title="Google Local Guides Ranking - ap">
            <img src={badge} alt="Google Local Guides Ranking Badge of ap" />
          </a>
          <SocialIcons className={styles.socials} />
        </div>
      </div>
    </div>
  )
}
